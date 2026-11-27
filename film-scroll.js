// The sticky section's scrollable distance represents one complete screening.
function paceFilmScroll(film, screen, motionPreference, playbackTime, unavailable) {
  let accepted = window.scrollY;
  let cursor = accepted;
  let destination = accepted;
  let frame = 0;
  let previousTick = 0;
  let touch = null;
  let chapterHash = "";
  let chapterSeek = false;
  let ticketPosition = null;
  let tapTime = 0;

  function bounds() {
    const rect = film.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    const span = Math.max(1, rect.height - screen.clientHeight);
    return {top, span, end: top + span};
  }
  function cancel() {
    cancelAnimationFrame(frame);
    frame = previousTick = 0;
    destination = cursor = accepted = window.scrollY;
    tapTime = 0;
  }
  function write(y) {
    cursor = y;
    window.scrollTo({top: y, behavior: "instant"});
    accepted = window.scrollY;
  }
  function enabled() {
    return !motionPreference.matches && !unavailable() && !document.hidden;
  }
  function intercept(from, to, box) {
    return enabled() && playbackTime() < RAIL_FILM_SECONDS && to > from && to > box.top;
  }
  function step(now) {
    frame = 0;
    if (!enabled()) { cancel(); return; }
    const {top, span, end} = bounds();
    const seconds = Math.min(.1, Math.max(0, now - previousTick) / 1000);
    previousTick = now;
    const pixelsPerFilmSecond = span / RAIL_FILM_SECONDS;
    const position = (cursor - top) / pixelsPerFilmSecond;
    const speed = pixelsPerFilmSecond * filmRateAt(position);
    // Allow enough lead to cross the next chapter boundary, even on rounded scroll positions.
    const buffered = top + (playbackTime() + .12) * pixelsPerFilmSecond;
    const next = Math.min(destination, end, buffered, cursor + seconds * speed);
    if (next > cursor) write(next);
    if (cursor + .01 < Math.min(destination, end)) frame = requestAnimationFrame(step);
  }
  function advance(to, box) {
    if (accepted < box.top) write(box.top);
    destination = Math.max(cursor, to);
    if (!frame) {
      previousTick = performance.now();
      frame = requestAnimationFrame(step);
    }
  }
  function input(delta) {
    if (delta <= 0) { cancel(); return false; }
    const box = bounds();
    const to = Math.max(window.scrollY, destination) + delta;
    if (!intercept(window.scrollY, to, box)) return false;
    advance(to, box);
    return true;
  }
  function recognizeChapter() {
    const hash = location.hash;
    if (!["#gangway-door", "#rain-window", "#shoulder"].includes(hash)) {
      chapterHash = "";
      return false;
    }
    const atAnchor = Math.abs(document.getElementById(hash.slice(1)).getBoundingClientRect().top) <= 2;
    if (!atAnchor || chapterHash === hash) return false;
    chapterHash = hash;
    chapterSeek = true;
    return true;
  }
  function nativeScroll() {
    if (recognizeChapter()) { cancel(); return; }
    if (restoreTicketOnResize()) return;
    const y = window.scrollY;
    if (y === accepted) return;
    const box = bounds();
    if (ticketPosition) {
      ticketPosition = y >= box.end - 1 ? {end: box.end, offset: Math.max(0, y - box.end)} : null;
    }
    if (!intercept(accepted, y, box)) { cancel(); return; }
    // Scrollbar drags and momentum that began above the sticky screen can bypass input events.
    write(Math.max(cursor, box.top));
    advance(Math.max(y, destination), box);
  }
  function restoreTicketOnResize() {
    if (!ticketPosition) return false;
    const {end} = bounds();
    if (Math.abs(end - ticketPosition.end) < 1) return false;
    // Mobile viewport changes move the end of the sticky section beneath a stationary reader.
    write(end + ticketPosition.offset);
    cancel();
    ticketPosition = {end, offset: Math.max(0, accepted - end)};
    return true;
  }
  window.addEventListener("scroll", nativeScroll, {passive: true});
  window.addEventListener("resize", restoreTicketOnResize);
  window.addEventListener("wheel", event => {
    if (!event.cancelable || event.ctrlKey || event.defaultPrevented || document.querySelector("dialog[open]")) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    if (input(event.deltaY * unit)) event.preventDefault();
  }, {passive: false});
  window.addEventListener("touchstart", event => {
    if (event.touches.length !== 1) cancel();
    touch = event.touches.length === 1 ? {y: event.touches[0].clientY, held: false} : null;
  }, {passive: true});
  window.addEventListener("touchmove", event => {
    if (!touch || !event.cancelable || event.touches.length !== 1 || document.querySelector("dialog[open]")) return;
    const y = event.touches[0].clientY;
    const delta = touch.y - y;
    touch.y = y;
    if (!delta) return;
    if (input(delta)) {
      event.preventDefault();
      touch.held = true;
    } else if (touch.held) {
      event.preventDefault();
      write(window.scrollY + delta);
      cancel();
    }
  }, {passive: false});
  window.addEventListener("touchend", () => { touch = null; }, {passive: true});
  window.addEventListener("touchcancel", () => { touch = null; }, {passive: true});
  window.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
        document.querySelector("dialog[open]") || event.target.closest("input,select,textarea,[contenteditable=true]")) return;
    if (["Home","PageUp","ArrowUp"].includes(event.key) || (event.key === " " && event.shiftKey)) { cancel(); return; }
    if (event.key === " " && event.target.closest("button,a")) return;
    const delta = {End: document.documentElement.scrollHeight, ArrowDown: 40, PageDown: innerHeight * .9, " ": innerHeight * .9}[event.key];
    if (delta && input(delta)) event.preventDefault();
  });
  document.addEventListener("visibilitychange", cancel);
  motionPreference.addEventListener("change", cancel);
  recognizeChapter();
  return {
    progressForPlayback(progress) {
      return Math.max(progress, tapTime / RAIL_FILM_SECONDS);
    },
    tapForward() {
      const box = bounds();
      const time = playbackTime();
      if (time >= RAIL_FILM_SECONDS || unavailable()) {
        document.querySelector("footer").scrollIntoView({behavior: motionPreference.matches ? "instant" : "smooth"});
        return;
      }
      const position = Math.max(0, (window.scrollY-box.top) / box.span * RAIL_FILM_SECONDS);
      if (motionPreference.matches) {
        const stills = [2,4.9,8,12.4,15,17.5,20.1,27.9,32.5,38.8,42.5,44.6,45.9,47,RAIL_FILM_SECONDS];
        const next = stills.find(end => end > position+.08) ?? RAIL_FILM_SECONDS;
        window.scrollTo({top: box.top + box.span * next / RAIL_FILM_SECONDS, behavior:"instant"});
        return;
      }
      const requested = Math.max(time-.03, position, tapTime);
      const boundary = RAIL_CHAPTER_ENDS.find(end => end > requested) ?? RAIL_FILM_SECONDS;
      tapTime = Math.min(RAIL_FILM_SECONDS, boundary+.12);
      const to = box.top + box.span*tapTime/RAIL_FILM_SECONDS;
      advance(Math.max(destination, to), box);
    },
    consumeChapterLink() {
      const jump = chapterSeek;
      chapterSeek = false;
      return jump;
    },
    finish() {
      const {top, end} = bounds();
      if (!enabled() || window.scrollY < top - 1 || window.scrollY > end + 1) return;
      const overflow = Math.max(0, destination - end);
      cancel();
      // The pinned screen is already black. Collapse the unused scroll distance in place.
      write(end);
      destination = accepted;
      ticketPosition = {end, offset: 0};
      if (overflow > 0) window.scrollBy({top: overflow, behavior: "smooth"});
    }
  };
}
