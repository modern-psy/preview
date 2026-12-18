(() => {
  const page = document.querySelector(".academy-page");

  if (!page) return;

  if (typeof window.__academyComponentsCleanup === "function") {
    window.__academyComponentsCleanup();
  }

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const touchPointerQuery = window.matchMedia("(hover: none), (pointer: coarse)");
  const componentCleanups = [];
  const touchHighlightTones = ["is-bright", "is-medium", "is-muted", "is-medium"];
  const neighborOffsets = [
    { column: -1, row: 0 },
    { column: 1, row: 0 },
    { column: 0, row: -1 },
    { column: 0, row: 1 },
  ];
  const neighborDelays = { medium: 70, muted: 130 };
  const defaultCometOrigins = [
    { x: 382, y: 164, size: 16 },
    { x: 282, y: 264, size: 12 },
    { x: 1082, y: 164, size: 20 },
    { x: 982, y: 64, size: 10 },
  ];
  const cometDirections = [
    { name: "right", x: 1, y: 0, angle: 0 },
    { name: "down", x: 0, y: 1, angle: 90 },
    { name: "left", x: -1, y: 0, angle: 180 },
    { name: "up", x: 0, y: -1, angle: 270 },
  ];

  page.querySelectorAll("[data-cta-grid]").forEach((component) => {
    const stage = component.querySelector("[data-cta-grid-stage]");
    const highlightLayer = component.querySelector("[data-cta-grid-highlights]");
    const cometLayer = component.querySelector("[data-cta-comet-layer]");

    if (!stage || !highlightLayer) return;

    component.dataset.interactiveGridInitialized = "true";

    const cells = new Map();
    const gridCellSize = Number.parseFloat(stage.dataset.gridCellSize || "100");
    const gridOrigin = {
      x: Number.parseFloat(stage.dataset.gridOriginX || "82"),
      y: Number.parseFloat(stage.dataset.gridOriginY || "64"),
    };
    const gridColumns = {
      min: Number.parseInt(stage.dataset.gridColumnMin || "-1", 10),
      max: Number.parseInt(stage.dataset.gridColumnMax || "11", 10),
    };
    const gridRows = {
      min: Number.parseInt(stage.dataset.gridRowMin || "-1", 10),
      max: Number.parseInt(stage.dataset.gridRowMax || "2", 10),
    };
    let activeCellKey = "";
    let pointerFrame = 0;
    let resizeFrame = 0;
    let latestPointer = null;
    let isInViewport = false;
    let cometTimer = 0;
    let isDestroyed = false;

    const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
    const isTouchGridMode = () =>
      touchPointerQuery.matches || !finePointerQuery.matches;

    const clearHighlights = () => {
      cells.forEach((cell) => {
        cell.classList.remove(
          "is-muted",
          "is-medium",
          "is-bright",
          "is-touch-static",
        );
      });
      activeCellKey = "";
    };

    const buildCells = () => {
      clearHighlights();
      highlightLayer.replaceChildren();
      cells.clear();

      for (let row = gridRows.min; row <= gridRows.max; row += 1) {
        for (let column = gridColumns.min; column <= gridColumns.max; column += 1) {
          const cell = document.createElement("span");
          const key = `${column}:${row}`;

          cell.className = "interactive-grid_cell";
          cell.style.setProperty(
            "--grid-cell-x",
            `${gridOrigin.x + column * gridCellSize}px`,
          );
          cell.style.setProperty(
            "--grid-cell-y",
            `${gridOrigin.y + row * gridCellSize}px`,
          );
          cell.style.setProperty("--grid-cell-size", `${gridCellSize}px`);
          highlightLayer.append(cell);
          cells.set(key, cell);
        }
      }
    };

    const setHighlight = (column, row, className, delay = 0) => {
      const cell = cells.get(`${column}:${row}`);

      if (!cell) return;

      cell.style.setProperty("--grid-cell-delay", `${delay}ms`);
      cell.classList.add(className);
    };

    const shuffle = (items) => {
      const shuffled = [...items];

      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
      }

      return shuffled;
    };

    const getTouchHighlightCandidates = () => {
      const componentRect = component.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const visibleBounds = {
        top: Math.max(componentRect.top, stageRect.top),
        right: Math.min(componentRect.right, stageRect.right),
        bottom: Math.min(componentRect.bottom, stageRect.bottom),
        left: Math.max(componentRect.left, stageRect.left),
      };
      const visibleWidth = Math.max(0, visibleBounds.right - visibleBounds.left);
      const visibleHeight = Math.max(0, visibleBounds.bottom - visibleBounds.top);
      const insetX = Math.min(gridCellSize * 0.6, visibleWidth * 0.18);
      const insetY = Math.min(gridCellSize * 0.45, visibleHeight * 0.16);

      const collectCandidates = (candidateInsetX, candidateInsetY) => {
        const candidates = [];

        for (let row = gridRows.min; row <= gridRows.max; row += 1) {
          for (let column = gridColumns.min; column <= gridColumns.max; column += 1) {
            const centerX =
              stageRect.left + gridOrigin.x + column * gridCellSize + gridCellSize / 2;
            const centerY =
              stageRect.top + gridOrigin.y + row * gridCellSize + gridCellSize / 2;

            if (
              centerX >= visibleBounds.left + candidateInsetX &&
              centerX <= visibleBounds.right - candidateInsetX &&
              centerY >= visibleBounds.top + candidateInsetY &&
              centerY <= visibleBounds.bottom - candidateInsetY
            ) {
              candidates.push({ column, row, x: centerX, y: centerY });
            }
          }
        }

        return candidates;
      };
      const insetCandidates = collectCandidates(insetX, insetY);

      return insetCandidates.length >= 4 ? insetCandidates : collectCandidates(0, 0);
    };

    const applyTouchHighlights = () => {
      clearHighlights();

      if (!isTouchGridMode() || reducedMotionQuery.matches) {
        component.dataset.gridInputMode = reducedMotionQuery.matches
          ? "reduced-motion"
          : "fine";
        return;
      }

      component.dataset.gridInputMode = "touch-static";

      const candidates = getTouchHighlightCandidates();

      if (!candidates.length) return;

      const bounds = candidates.reduce(
        (result, candidate) => ({
          minX: Math.min(result.minX, candidate.x),
          maxX: Math.max(result.maxX, candidate.x),
          minY: Math.min(result.minY, candidate.y),
          maxY: Math.max(result.maxY, candidate.y),
        }),
        { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
      );
      const midpoint = {
        x: (bounds.minX + bounds.maxX) / 2,
        y: (bounds.minY + bounds.maxY) / 2,
      };
      const quadrantChecks = [
        (candidate) => candidate.x <= midpoint.x && candidate.y <= midpoint.y,
        (candidate) => candidate.x > midpoint.x && candidate.y <= midpoint.y,
        (candidate) => candidate.x <= midpoint.x && candidate.y > midpoint.y,
        (candidate) => candidate.x > midpoint.x && candidate.y > midpoint.y,
      ];
      const selected = [];

      quadrantChecks.forEach((isInQuadrant) => {
        const options = candidates.filter(
          (candidate) =>
            isInQuadrant(candidate) &&
            !selected.some(
              (selectedCandidate) =>
                selectedCandidate.column === candidate.column &&
                selectedCandidate.row === candidate.row,
            ),
        );

        if (options.length) {
          selected.push(options[Math.floor(Math.random() * options.length)]);
        }
      });

      shuffle(candidates).forEach((candidate) => {
        if (selected.length >= 4) return;
        if (
          selected.some(
            (selectedCandidate) =>
              selectedCandidate.column === candidate.column &&
              selectedCandidate.row === candidate.row,
          )
        ) {
          return;
        }

        selected.push(candidate);
      });

      selected.slice(0, 4).forEach((candidate, index) => {
        const cell = cells.get(`${candidate.column}:${candidate.row}`);

        if (!cell) return;

        setHighlight(candidate.column, candidate.row, touchHighlightTones[index]);
        cell.classList.add("is-touch-static");
      });
    };

    const updateGrid = (clientX, clientY) => {
      if (isTouchGridMode() || reducedMotionQuery.matches) return;

      const stageRect = stage.getBoundingClientRect();
      const column = clamp(
        Math.floor((clientX - stageRect.left - gridOrigin.x) / gridCellSize),
        gridColumns.min,
        gridColumns.max,
      );
      const row = clamp(
        Math.floor((clientY - stageRect.top - gridOrigin.y) / gridCellSize),
        gridRows.min,
        gridRows.max,
      );
      const nextCellKey = `${column}:${row}`;

      if (activeCellKey === nextCellKey) return;

      clearHighlights();
      setHighlight(column, row, "is-bright");

      const availableOffsets = neighborOffsets.filter(
        (offset) =>
          column + offset.column >= gridColumns.min &&
          column + offset.column <= gridColumns.max &&
          row + offset.row >= gridRows.min &&
          row + offset.row <= gridRows.max,
      );
      const cornerPairs = [];

      for (let firstIndex = 0; firstIndex < availableOffsets.length; firstIndex += 1) {
        for (
          let secondIndex = firstIndex + 1;
          secondIndex < availableOffsets.length;
          secondIndex += 1
        ) {
          const first = availableOffsets[firstIndex];
          const second = availableOffsets[secondIndex];
          const dotProduct = first.column * second.column + first.row * second.row;

          if (dotProduct === 0) cornerPairs.push([first, second]);
        }
      }

      const selectedPair =
        cornerPairs[Math.floor(Math.random() * cornerPairs.length)] || [];
      const [mediumOffset, mutedOffset] = selectedPair;

      if (mediumOffset) {
        setHighlight(
          column + mediumOffset.column,
          row + mediumOffset.row,
          "is-medium",
          neighborDelays.medium,
        );
      }

      if (mutedOffset) {
        setHighlight(
          column + mutedOffset.column,
          row + mutedOffset.row,
          "is-muted",
          neighborDelays.muted,
        );
      }

      activeCellKey = nextCellKey;
    };

    const handlePointerPosition = (event) => {
      if (isTouchGridMode() || reducedMotionQuery.matches) return;

      latestPointer = { x: event.clientX, y: event.clientY };

      if (pointerFrame) return;

      pointerFrame = window.requestAnimationFrame(() => {
        pointerFrame = 0;
        if (latestPointer) updateGrid(latestPointer.x, latestPointer.y);
      });
    };

    const handlePointerLeave = () => {
      latestPointer = null;
      window.cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;

      if (!isTouchGridMode()) clearHighlights();
    };

    const requestCellBuild = () => {
      if (!isTouchGridMode() || resizeFrame) return;

      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = 0;
        applyTouchHighlights();
      });
    };

    const syncGridInputMode = () => {
      latestPointer = null;
      window.cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;

      if ((isTouchGridMode() || reducedMotionQuery.matches) && cometLayer) {
        cometLayer.replaceChildren();
      }

      applyTouchHighlights();
    };

    const spawnComet = () => {
      if (
        isDestroyed ||
        !isInViewport ||
        document.hidden ||
        reducedMotionQuery.matches ||
        isTouchGridMode() ||
        !cometLayer
      ) {
        return;
      }

      const origin =
        defaultCometOrigins[Math.floor(Math.random() * defaultCometOrigins.length)];
      const direction =
        cometDirections[Math.floor(Math.random() * cometDirections.length)];
      const startGap = origin.size / 2 + 4;
      const distance = 32 + Math.random() * 28;
      const startX = origin.x + direction.x * startGap;
      const startY = origin.y + direction.y * startGap;
      const offsetX = direction.x * distance;
      const offsetY = direction.y * distance;
      const comet = document.createElement("span");

      comet.className = "cta_comet";
      comet.dataset.direction = direction.name;
      comet.style.left = `${startX}px`;
      comet.style.top = `${startY}px`;
      cometLayer.append(comet);

      if (typeof comet.animate !== "function") {
        comet.remove();
        return;
      }

      const animation = comet.animate(
        [
          {
            opacity: 0,
            transform: `translate3d(0, 0, 0) rotate(${direction.angle}deg)`,
          },
          { opacity: 0.38, offset: 0.24 },
          {
            opacity: 0,
            transform: `translate3d(${offsetX}px, ${offsetY}px, 0) rotate(${direction.angle}deg)`,
          },
        ],
        {
          duration: 300,
          easing: "cubic-bezier(0.4, 0, 0.2, 1)",
        },
      );

      animation.addEventListener("finish", () => comet.remove(), { once: true });
      animation.addEventListener("cancel", () => comet.remove(), { once: true });
    };

    const scheduleComet = () => {
      window.clearTimeout(cometTimer);

      if (isDestroyed || reducedMotionQuery.matches || isTouchGridMode()) return;

      cometTimer = window.setTimeout(() => {
        spawnComet();
        scheduleComet();
      }, 4200 + Math.random() * 4200);
    };

    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries) => {
              isInViewport = entries.some((entry) => entry.isIntersecting);
            },
            { threshold: 0.15 },
          )
        : null;
    const resizeObserver =
      "ResizeObserver" in window ? new ResizeObserver(requestCellBuild) : null;

    buildCells();
    applyTouchHighlights();
    component.addEventListener("pointerenter", handlePointerPosition);
    component.addEventListener("pointermove", handlePointerPosition);
    component.addEventListener("pointerleave", handlePointerLeave);
    resizeObserver?.observe(component);
    observer?.observe(component);
    finePointerQuery.addEventListener("change", syncGridInputMode);
    touchPointerQuery.addEventListener("change", syncGridInputMode);
    reducedMotionQuery.addEventListener("change", syncGridInputMode);

    if (!observer) isInViewport = true;
    scheduleComet();

    componentCleanups.push(() => {
      isDestroyed = true;
      window.clearTimeout(cometTimer);
      window.cancelAnimationFrame(pointerFrame);
      window.cancelAnimationFrame(resizeFrame);
      resizeObserver?.disconnect();
      observer?.disconnect();
      component.removeEventListener("pointerenter", handlePointerPosition);
      component.removeEventListener("pointermove", handlePointerPosition);
      component.removeEventListener("pointerleave", handlePointerLeave);
      finePointerQuery.removeEventListener("change", syncGridInputMode);
      touchPointerQuery.removeEventListener("change", syncGridInputMode);
      reducedMotionQuery.removeEventListener("change", syncGridInputMode);
      highlightLayer.replaceChildren();
      cometLayer?.replaceChildren();
      delete component.dataset.interactiveGridInitialized;
      delete component.dataset.gridInputMode;
    });
  });

  page.querySelectorAll("[data-accordion]").forEach((accordion) => {
    const items = Array.from(accordion.querySelectorAll("[data-accordion-item]"));
    const itemAnimations = new Map();
    const listeners = [];
    const singleOpen = accordion.hasAttribute("data-accordion-single");

    const getParts = (item) => ({
      summary: item.querySelector("[data-accordion-trigger]"),
      panel: item.querySelector("[data-accordion-panel]"),
    });

    const syncState = (item, isOpen) => {
      const { summary } = getParts(item);

      summary?.setAttribute("aria-expanded", String(isOpen));
      item.dataset.accordionState = isOpen ? "open" : "closed";
    };

    const setOpen = (item, shouldOpen, shouldAnimate = true) => {
      const { summary, panel } = getParts(item);

      if (!summary || !panel) return;

      itemAnimations.get(item)?.cancel();
      itemAnimations.delete(item);

      if (
        !shouldAnimate ||
        reducedMotionQuery.matches ||
        typeof panel.animate !== "function"
      ) {
        item.open = shouldOpen;
        syncState(item, shouldOpen);
        return;
      }

      summary.setAttribute("aria-expanded", String(shouldOpen));

      if (shouldOpen) {
        item.open = true;
        item.dataset.accordionState = "opening";

        const targetHeight = panel.scrollHeight;
        const animation = panel.animate(
          [
            { height: "0px", opacity: 0 },
            { height: `${targetHeight}px`, opacity: 1 },
          ],
          {
            duration: 300,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          },
        );

        itemAnimations.set(item, animation);
        animation.addEventListener(
          "finish",
          () => {
            itemAnimations.delete(item);
            syncState(item, true);
          },
          { once: true },
        );
        return;
      }

      if (!item.open) {
        syncState(item, false);
        return;
      }

      item.dataset.accordionState = "closing";

      const startHeight = panel.getBoundingClientRect().height;
      const animation = panel.animate(
        [
          { height: `${startHeight}px`, opacity: 1 },
          { height: "0px", opacity: 0 },
        ],
        {
          duration: 300,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        },
      );

      itemAnimations.set(item, animation);
      animation.addEventListener(
        "finish",
        () => {
          itemAnimations.delete(item);
          item.open = false;
          syncState(item, false);
        },
        { once: true },
      );
    };

    items.forEach((item) => {
      const { summary } = getParts(item);

      if (!summary) return;

      syncState(item, item.open);

      const handleSummaryClick = (event) => {
        event.preventDefault();

        const shouldOpen =
          !item.open || item.dataset.accordionState === "closing";

        if (shouldOpen && singleOpen) {
          items.forEach((otherItem) => {
            if (otherItem !== item) setOpen(otherItem, false);
          });
        }

        setOpen(item, shouldOpen);
      };

      summary.addEventListener("click", handleSummaryClick);
      listeners.push(() => summary.removeEventListener("click", handleSummaryClick));
    });

    accordion.dataset.accordionInitialized = "true";

    componentCleanups.push(() => {
      listeners.splice(0).forEach((removeListener) => removeListener());
      itemAnimations.forEach((animation) => animation.cancel());
      itemAnimations.clear();
      items.forEach((item) => {
        delete item.dataset.accordionState;
      });
      delete accordion.dataset.accordionInitialized;
    });
  });

  page.querySelectorAll("[data-academy-slider]").forEach((slider) => {
    const component = slider.closest("[data-slider-component]") || slider;
    const previousButton = component.querySelector("[data-slider-previous]");
    const nextButton = component.querySelector("[data-slider-next]");
    const sliderQuery = window.matchMedia("(min-width: 32.5625rem)");
    let splide = null;
    let wheelDistance = 0;
    let wheelIdleTimer = 0;
    let wheelLastMoveAt = Number.NEGATIVE_INFINITY;
    let wheelLastDirection = 0;
    let wheelPreviousMagnitude = 0;
    let wheelAwaitingFreshImpulse = false;

    const updateControls = () => {
      const endIndex = splide?.Components.Controller.getEnd() ?? 0;

      if (previousButton) previousButton.disabled = !splide || splide.index <= 0;
      if (nextButton) nextButton.disabled = !splide || splide.index >= endIndex;
    };

    const showPrevious = () => splide?.go("<");
    const showNext = () => splide?.go(">");

    const resetWheelGesture = () => {
      wheelDistance = 0;
      wheelIdleTimer = 0;
      wheelLastDirection = 0;
      wheelPreviousMagnitude = 0;
      wheelAwaitingFreshImpulse = false;
    };

    const handleWheel = (event) => {
      if (!splide) return;

      const horizontalDistance = Math.abs(event.deltaX);
      const verticalDistance = Math.abs(event.deltaY);

      if (horizontalDistance < 1 || horizontalDistance <= verticalDistance) return;

      event.preventDefault();
      window.clearTimeout(wheelIdleTimer);
      wheelIdleTimer = window.setTimeout(resetWheelGesture, 140);

      const deltaMultiplier =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? window.innerWidth
            : 1;
      const normalizedDelta = event.deltaX * deltaMultiplier;
      const normalizedMagnitude = Math.abs(normalizedDelta);
      const normalizedDirection = Math.sign(normalizedDelta);
      const eventTime = event.timeStamp;

      if (wheelAwaitingFreshImpulse) {
        const impulseDelayElapsed = eventTime - wheelLastMoveAt >= 96;
        const directionChanged = normalizedDirection !== wheelLastDirection;
        const magnitudeIncreased =
          normalizedMagnitude >= 4 &&
          normalizedMagnitude >= wheelPreviousMagnitude * 1.35;

        wheelPreviousMagnitude = normalizedMagnitude;

        if (!impulseDelayElapsed || (!directionChanged && !magnitudeIncreased)) {
          return;
        }

        wheelDistance = 0;
        wheelAwaitingFreshImpulse = false;
      }

      if (wheelDistance !== 0 && Math.sign(wheelDistance) !== normalizedDirection) {
        wheelDistance = 0;
      }

      wheelDistance += normalizedDelta;
      wheelPreviousMagnitude = normalizedMagnitude;

      if (Math.abs(wheelDistance) < 36) return;

      wheelDistance = 0;
      wheelLastMoveAt = eventTime;
      wheelLastDirection = normalizedDirection;
      wheelAwaitingFreshImpulse = true;

      if (normalizedDirection > 0) showNext();
      else showPrevious();
    };

    const handleKeydown = (event) => {
      if (
        !splide ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        showPrevious();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        showNext();
      }
    };

    const focusSlider = () => slider.focus({ preventScroll: true });

    const destroySlider = () => {
      if (!splide) return;

      splide.destroy(true);
      splide = null;
      delete slider.dataset.splideInitialized;
      updateControls();
    };

    const mountSlider = () => {
      if (
        splide ||
        !sliderQuery.matches ||
        typeof window.Splide !== "function"
      ) {
        updateControls();
        return;
      }

      splide = new window.Splide(slider, {
        type: "slide",
        autoWidth: true,
        gap: "var(--slider-gap, 1rem)",
        arrows: false,
        pagination: false,
        drag: true,
        keyboard: false,
        wheel: false,
        snap: true,
        rewind: false,
        waitForTransition: false,
        perMove: 1,
        speed: 650,
        reducedMotion: {
          speed: 0,
          rewindSpeed: 0,
          autoplay: "pause",
        },
        i18n: {
          prev: "Предыдущие преподаватели",
          next: "Следующие преподаватели",
          first: "Перейти к первому преподавателю",
          last: "Перейти к последнему преподавателю",
          slideX: "Перейти к слайду %s",
          pageX: "Перейти на страницу %s",
          carousel: "Преподаватели курса",
          select: "Выберите слайд",
          slide: "Слайд",
          slideLabel: "%s из %s",
        },
      });

      splide.on("mounted moved updated resized", updateControls);
      splide.mount();
      slider.dataset.splideInitialized = "true";
    };

    const syncSliderMode = () => {
      if (sliderQuery.matches) mountSlider();
      else destroySlider();
    };

    previousButton?.addEventListener("click", showPrevious);
    nextButton?.addEventListener("click", showNext);
    slider.addEventListener("wheel", handleWheel, { passive: false });
    slider.addEventListener("pointerdown", focusSlider);
    component.addEventListener("keydown", handleKeydown);
    sliderQuery.addEventListener("change", syncSliderMode);
    syncSliderMode();

    componentCleanups.push(() => {
      previousButton?.removeEventListener("click", showPrevious);
      nextButton?.removeEventListener("click", showNext);
      slider.removeEventListener("wheel", handleWheel);
      slider.removeEventListener("pointerdown", focusSlider);
      component.removeEventListener("keydown", handleKeydown);
      sliderQuery.removeEventListener("change", syncSliderMode);
      window.clearTimeout(wheelIdleTimer);
      destroySlider();
    });
  });

  const cleanup = () => {
    componentCleanups.splice(0).forEach((componentCleanup) => componentCleanup());
    window.removeEventListener("pagehide", cleanup);

    if (window.__academyComponentsCleanup === cleanup) {
      delete window.__academyComponentsCleanup;
    }
  };

  window.__academyComponentsCleanup = cleanup;
  window.addEventListener("pagehide", cleanup, { once: true });
})();
(() => {
  const page = document.querySelector('[data-page="trauma-therapy"], .trauma-page');

  if (!page) {
    return;
  }

  const documentRoot = document.documentElement;
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (typeof window.__traumaAnchorScrollCleanup === "function") {
    window.__traumaAnchorScrollCleanup();
  }

  let anchorScrollFrame = 0;
  let anchorScrollInitialBehavior = "";
  let anchorScrollInterrupted = false;
  const anchorScrollInterruptEvents = ["wheel", "touchstart", "keydown"];

  const restoreAnchorScrollBehavior = () => {
    documentRoot.style.scrollBehavior = anchorScrollInitialBehavior;
  };

  const removeAnchorScrollInterrupts = () => {
    anchorScrollInterruptEvents.forEach((eventName) => {
      window.removeEventListener(eventName, cancelAnchorScroll);
    });
  };

  const cancelAnchorScroll = () => {
    anchorScrollInterrupted = true;

    if (anchorScrollFrame) {
      window.cancelAnimationFrame(anchorScrollFrame);
      anchorScrollFrame = 0;
    }

    removeAnchorScrollInterrupts();
    restoreAnchorScrollBehavior();
  };

  const handleAnchorClick = (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !(event.target instanceof Element)
    ) {
      return;
    }

    const link = event.target.closest('a[href^="#"]:not(.skip-link)');
    const hash = link?.getAttribute("href");

    if (
      !link ||
      !hash ||
      hash === "#" ||
      link.hasAttribute("data-tilda-popup-link")
    ) {
      return;
    }

    const target = document.getElementById(hash.slice(1));

    if (!target) {
      return;
    }

    event.preventDefault();
    cancelAnchorScroll();

    const scrollMarginTop =
      Number.parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0;
    const startY = window.scrollY;
    const targetY = Math.max(
      0,
      target.getBoundingClientRect().top + startY - scrollMarginTop,
    );
    const distance = targetY - startY;

    if (window.location.hash === hash) {
      window.history.replaceState(null, "", hash);
    } else {
      window.history.pushState(null, "", hash);
    }

    anchorScrollInitialBehavior = documentRoot.style.scrollBehavior;
    documentRoot.style.scrollBehavior = "auto";

    if (reducedMotionQuery.matches || Math.abs(distance) < 1) {
      window.scrollTo(0, targetY);
      restoreAnchorScrollBehavior();
      return;
    }

    const duration = Math.min(900, Math.max(480, Math.abs(distance) * 0.28));
    const startTime = performance.now();
    anchorScrollInterrupted = false;

    anchorScrollInterruptEvents.forEach((eventName) => {
      window.addEventListener(eventName, cancelAnchorScroll, { passive: true });
    });

    const renderAnchorScroll = (currentTime) => {
      const progress = Math.min(1, (currentTime - startTime) / duration);
      const easedProgress = 1 - (1 - progress) ** 3;

      window.scrollTo(0, startY + distance * easedProgress);

      if (progress < 1 && !anchorScrollInterrupted) {
        anchorScrollFrame = window.requestAnimationFrame(renderAnchorScroll);
        return;
      }

      anchorScrollFrame = 0;
      removeAnchorScrollInterrupts();
      restoreAnchorScrollBehavior();
    };

    anchorScrollFrame = window.requestAnimationFrame(renderAnchorScroll);
  };

  page.dataset.anchorScrollInitialized = "true";
  page.addEventListener("click", handleAnchorClick);
  window.__traumaAnchorScrollCleanup = () => {
    page.removeEventListener("click", handleAnchorClick);
    cancelAnchorScroll();
    delete page.dataset.anchorScrollInitialized;
  };
})();

/* Старая форма заявки (lead-form с обязательной почтой и библиотекой intl-tel-input) с 18.12.2026 заменена
   общим компонентом request-form: его скрипт — request-form.js, отдельным файлом и отдельным T123 в Тильде. */


/* ---------- Дата старта и часы из CMS ----------
   С 18.12.2026. Курс в CMS: trauma-ptsd (тот же адрес у блока цены). Данные берутся из каталога Public API
   (/api/public/catalog): часы курса, статус набора и дата старта ближайшего потока.
   Куда ставить, задают метки data-cms в разметке:
     start-pill — плашка в первом экране: «Старт 3 марта» или «Лист ожидания»;
     start-note — строка под кнопкой «Начать учиться»: «Ближайший старт потока — 3 марта» или «Запись в лист ожидания»;
     hours-num — крупная цифра часов в первом экране;
     hours-word — подпись под цифрой: «академических часов»;
     hours — «120 академических часов» над программой.
   Набор закрыт (лист ожидания) — тексты про лист ожидания. Год у даты пишется, только если он не текущий.
   API не ответил за 8 секунд или курса нет в каталоге — остаются тексты из разметки (это запасной вариант).
   Можно менять: тексты в TEXT ниже. Адрес курса SLUG менять только вместе с блоком цены. */
(() => {
  const API = "https://modern-psy-asp-prod-8ceb.twc1.net";
  const SLUG = "trauma-ptsd";
  const NBSP = "\u00a0";
  const TEXT = {
    pillStart: "Старт ",
    noteStart: `Ближайший старт потока${NBSP}— `,
    pillWaitlist: "Лист ожидания",
    noteWaitlist: `Запись в${NBSP}лист ожидания`,
  };
  const nodes = (key) => document.querySelectorAll(`[data-cms="${key}"]`);
  const done = (node) => { node.dataset.cmsState = "ready"; };
  const putText = (key, text) => nodes(key).forEach((node) => { node.textContent = text; done(node); });
  /* «Старт 3 марта»: подпись и дата в <time datetime="2027-03-03"> */
  const putDate = (key, prefix, iso, label) => nodes(key).forEach((node) => {
    const time = document.createElement("time");
    time.dateTime = iso;
    time.textContent = label;
    node.replaceChildren(document.createTextNode(prefix), time);
    done(node);
  });
  const moscowYear = () => Number(new Intl.DateTimeFormat("ru-RU", { year: "numeric", timeZone: "Europe/Moscow" }).format(new Date()));
  const dateLabel = (iso) => {
    const date = new Date(`${iso}T00:00:00Z`);
    if (!Number.isFinite(date.getTime())) return "";
    const dayMonth = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" }).format(date).replace(" ", NBSP);
    return date.getUTCFullYear() === moscowYear() ? dayMonth : `${dayMonth} ${date.getUTCFullYear()}`;
  };
  const hoursWord = (hours) => {
    const last = hours % 10;
    const lastTwo = hours % 100;
    if (last === 1 && lastTwo !== 11) return "академический час";
    if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return "академических часа";
    return "академических часов";
  };

  if (!window.fetch || !document.querySelector("[data-cms]")) return;
  const controller = window.AbortController ? new AbortController() : null;
  const timer = controller && setTimeout(() => controller.abort(), 8000);
  fetch(`${API}/api/public/catalog`, { headers: { Accept: "application/json" }, signal: controller ? controller.signal : undefined })
    .then((response) => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.json(); })
    .then((data) => {
      const card = ((data && data.cards) || []).find((item) => item.slug === SLUG);
      if (!card) throw new Error(`курса ${SLUG} нет в каталоге`);
      if (Number.isInteger(card.hours) && card.hours > 0) {
        putText("hours-num", String(card.hours));
        nodes("hours-num").forEach((node) => { node.value = String(card.hours); });
        putText("hours-word", hoursWord(card.hours));
        putText("hours", `${card.hours}${NBSP}${hoursWord(card.hours)}`);
      }
      if (card.mode === "waitlist") {
        putText("start-pill", TEXT.pillWaitlist);
        putText("start-note", TEXT.noteWaitlist);
        return;
      }
      const label = card.startDate ? dateLabel(card.startDate) : "";
      if (!label) return; /* набор без даты («Старт в любое время»): остаётся текст разметки */
      putDate("start-pill", TEXT.pillStart, card.startDate, label);
      putDate("start-note", TEXT.noteStart, card.startDate, label);
    })
    .catch((error) => console.warn("[trauma-therapy] дата и часы из CMS не загрузились, остался текст страницы", error))
    .finally(() => { if (timer) clearTimeout(timer); });
})();
