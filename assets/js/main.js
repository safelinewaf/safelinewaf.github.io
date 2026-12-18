(() => {
  'use strict';

  const INVITE_CODE = 'MSVUQPWTEWKESFBZ4PREJCFOOMLD4YQI';
  const INVITE_URL = 'https://rivers.chaitin.cn/register?rc=' + INVITE_CODE;
  const PURCHASE_URL = 'https://rivers.chaitin.cn/console/app/safeline-cloud';

  /* ------------------------------------------------------------------------
     播放倍速：只改这个数字
     1 = 原速；1.5 = 1.5 倍速；2 = 两倍速。改完刷新页面生效。
     ------------------------------------------------------------------------ */
  const PLAYBACK_SPEED = {
    purchaseFlow: 1.6   // 购买教程（居中的购买动画，自动循环）
  };
  const normalizeSpeed = (value, fallback = 1) => {
    const speed = Number(value);
    return Number.isFinite(speed) && speed > 0 ? speed : fallback;
  };

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduceMotion = reduceQuery.matches;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const pad2 = (value) => String(value).padStart(2, '0');
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  /* ------------------------------------------------------------------------
     Shared setup: invite values, header, reveals, copy, gallery, lightbox
     ------------------------------------------------------------------------ */

  const setInviteValue = (node, value) => {
    if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') {
      node.value = value;
    } else {
      node.textContent = value;
    }
  };
  $$('[data-invite-code]').forEach((node) => {
    setInviteValue(node, INVITE_CODE);
  });
  $$('[data-invite-url]').forEach((node) => {
    setInviteValue(node, INVITE_URL);
  });
  $$('a[data-invite-link]').forEach((link) => {
    link.href = INVITE_URL;
  });

  const header = $('#site-header');
  const updateHeader = () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);
  };
  window.addEventListener('scroll', updateHeader, { passive: true });
  updateHeader();

  const revealEls = $$('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  const toastEl = $('#toast');
  let toastTimer;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-visible'), 2400);
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (error) {
        /* Fall through to the selection based copy path. */
      }
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.top = '0';
    helper.style.left = '-9999px';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.focus();
    helper.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (error) {
      copied = false;
    }
    helper.remove();
    return copied;
  }

  $$('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const type = button.dataset.copy;
      const text = type === 'link' ? INVITE_URL : INVITE_CODE;
      const label = type === 'link' ? '邀请链接' : '邀请码';
      const ok = await copyToClipboard(text);
      if (ok) {
        button.classList.add('is-copied');
        window.setTimeout(() => button.classList.remove('is-copied'), 1300);
        showToast(type === 'link'
          ? '邀请链接已复制，打开后微信扫码注册'
          : '邀请码已复制，下单时记得填写');
      } else {
        showToast(`复制失败，请手动复制${label}`);
      }
    });
  });

  $$('[data-copy-card]').forEach((card) => {
    card.addEventListener('click', (event) => {
      if (event.target.closest('input, textarea, button, a')) return;
      const button = $('[data-copy]', card);
      if (button) button.click();
    });
  });

  const inviteOpening = $('[data-invite-opening]');
  const inviteOpeningSpinner = $('[data-invite-opening-spinner]');
  const inviteOpeningCheck = $('[data-invite-opening-check]');
  const inviteOpeningTitle = $('[data-invite-opening-title]');
  const inviteOpeningText = $('[data-invite-opening-text]');
  const inviteOpeningHint = $('[data-invite-opening-hint]');
  const inviteOpeningActions = $('[data-invite-opening-actions]');
  const inviteOpeningRetry = $('[data-invite-opening-retry]');
  const inviteOpeningClose = $('[data-invite-opening-close]');
  let inviteOpeningTimer = 0;
  let inviteOpeningHideTimer = 0;

  function clearInviteOpeningTimers() {
    if (inviteOpeningTimer) {
      window.clearTimeout(inviteOpeningTimer);
      inviteOpeningTimer = 0;
    }
    if (inviteOpeningHideTimer) {
      window.clearTimeout(inviteOpeningHideTimer);
      inviteOpeningHideTimer = 0;
    }
  }

  function setInviteOpeningState(state) {
    if (!inviteOpening) return;
    inviteOpening.dataset.state = state;
    if (inviteOpeningSpinner) inviteOpeningSpinner.hidden = state !== 'opening';
    if (inviteOpeningCheck) inviteOpeningCheck.hidden = state !== 'opened';
    if (inviteOpeningActions) inviteOpeningActions.hidden = state === 'opening';
    if (inviteOpeningRetry) inviteOpeningRetry.hidden = state !== 'blocked';
    if (inviteOpeningTitle) {
      inviteOpeningTitle.textContent = state === 'opened'
        ? '注册页面已打开'
        : state === 'blocked'
          ? '新窗口被浏览器拦截'
          : '正在打开注册页面';
    }
    if (inviteOpeningText) {
      inviteOpeningText.textContent = state === 'opened'
        ? '注册页面已在新窗口打开，可返回继续注册。'
        : state === 'blocked'
          ? '请允许本站弹窗，然后重新打开注册页面。'
          : '请稍候，即将在新窗口打开雷池注册页。';
    }
  }

  function hideInviteOpening() {
    clearInviteOpeningTimers();
    if (inviteOpening) inviteOpening.hidden = true;
  }

  function attemptInviteOpening() {
    if (!inviteOpening || inviteOpening.hidden) return;
    inviteOpeningTimer = 0;
    const opened = window.open(INVITE_URL, '_blank');
    if (opened) {
      try {
        opened.opener = null;
      } catch (error) {
        /* The new tab may disallow opener access. */
      }
      setInviteOpeningState('opened');
      inviteOpeningHideTimer = window.setTimeout(hideInviteOpening, 1800);
    } else {
      setInviteOpeningState('blocked');
    }
  }

  function openInviteOpening() {
    if (!inviteOpening) {
      window.open(INVITE_URL, '_blank');
      return;
    }
    if (!inviteOpening.hidden) return;
    clearInviteOpeningTimers();
    setInviteOpeningState('opening');
    if (inviteOpeningHint) {
      inviteOpeningHint.textContent = '将自动复制邀请码；如复制失败，请返回页面手动复制。';
    }
    inviteOpening.hidden = false;
    copyToClipboard(INVITE_CODE).then((ok) => {
      if (!inviteOpeningHint) return;
      inviteOpeningHint.textContent = ok
        ? '已自动复制邀请码；如未复制，请返回页面手动复制。'
        : '邀请码复制失败，请返回页面手动复制。';
    });
    inviteOpeningTimer = window.setTimeout(attemptInviteOpening, reduceMotion ? 200 : 750);
  }

  $$('a[data-invite-link]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openInviteOpening();
    });
  });

  if (inviteOpeningRetry) {
    inviteOpeningRetry.addEventListener('click', () => {
      if (!inviteOpening || inviteOpening.hidden) return;
      clearInviteOpeningTimers();
      setInviteOpeningState('opening');
      attemptInviteOpening();
    });
  }

  if (inviteOpeningClose) {
    inviteOpeningClose.addEventListener('click', hideInviteOpening);
  }

  /* Evidence gallery */
  const evidenceMain = $('[data-evidence-main]');
  const evidenceImage = $('#evidence-image');
  const evidenceThumbs = $$('.evidence-thumb');
  function selectEvidence(thumb) {
    if (!evidenceMain || !thumb) return;
    evidenceMain.dataset.full = thumb.dataset.full || '';
    evidenceMain.dataset.caption = thumb.dataset.caption || '';
    evidenceMain.dataset.alt = thumb.dataset.alt || '';
    if (evidenceImage) {
      evidenceImage.src = thumb.dataset.full || '';
      evidenceImage.alt = thumb.dataset.alt || '';
    }
    evidenceThumbs.forEach((item) => {
      const active = item === thumb;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
  evidenceThumbs.forEach((thumb) => {
    thumb.addEventListener('click', () => selectEvidence(thumb));
  });
  if (evidenceMain) {
    const preloadSources = [
      'assets/images/console-detail.webp',
      'assets/images/console-dashboard.webp',
      'assets/images/commercial-statistics.webp'
    ];
    preloadSources.forEach((source) => {
      const image = new Image();
      image.src = source;
    });
  }

  /* Commercial dashboard loop: play only while the panel is on screen. */
  const motionVideo = $('.motion-video');
  if (motionVideo && !reduceMotion) {
    const playMotion = () => {
      const attempt = motionVideo.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
    };
    if ('IntersectionObserver' in window) {
      const motionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            playMotion();
          } else if (!motionVideo.paused) {
            motionVideo.pause();
          }
        });
      }, { threshold: 0.2 });
      motionObserver.observe(motionVideo);
    } else {
      playMotion();
    }
  }

  /* Lightbox */
  const lightbox = $('#lightbox');
  const lightboxImage = $('#lightbox-image');
  const lightboxCaption = $('#lightbox-caption');

  function openLightbox(trigger) {
    if (!lightbox || !lightboxImage || !lightboxCaption) return;
    const full = trigger.dataset.full || trigger.getAttribute('src') || '';
    if (!full) return;
    lightboxImage.src = full;
    lightboxImage.alt = trigger.dataset.alt || '';
    lightboxCaption.textContent = trigger.dataset.caption || '';
    if (typeof lightbox.showModal === 'function' && !lightbox.open) {
      lightbox.showModal();
    }
  }

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const closer = target.closest('[data-lightbox-close]');
    if (closer) {
      lightbox?.close();
      return;
    }
    const trigger = target.closest('[data-lightbox]');
    if (trigger) {
      event.preventDefault();
      openLightbox(trigger);
      return;
    }
    if (lightbox && event.target === lightbox) {
      lightbox.close();
    }
  });

  /* ------------------------------------------------------------------------
     Purchase walkthrough
     ------------------------------------------------------------------------ */

  const buy = $('[data-buy]');
  if (buy) {
    const buyScenes = $$('.buy-scene', buy);
    const buyToggle = $('[data-buy-toggle]', buy);
    const buyToggleText = $('[data-buy-toggle-text]', buy);
    const buyToggleIcon = $('[data-buy-toggle] use', buy);
    const buyPrev = $('[data-buy-prev]', buy);
    const buyNext = $('[data-buy-next]', buy);
    const buyTitleEl = $('[data-buy-title]', buy);
    const buyDescEl = $('[data-buy-desc]', buy);
    const buyTipEl = $('[data-buy-tip]', buy);
    const buyUrlEl = $('[data-buy-url]', buy);
    const buyStatusEl = $('[data-buy-status]', buy);
    const buyProgressSteps = $$('[data-buy-progress-step]', buy);
    const buyProgressFills = $$('[data-buy-progress-fill]', buy);
    const planStepButtons = $$('[data-plan-change]', buy);
    const planYearsEl = $('[data-plan-years]', buy);
    const planQuantityEl = $('[data-plan-quantity]', buy);
    const planSummaryYearsEl = $('[data-plan-summary-years]', buy);
    const planSummaryQuantityEl = $('[data-plan-summary-quantity]', buy);
    const planSummaryEditionEl = $('[data-plan-summary-edition]', buy);
    const planEditionButtons = $$('[data-plan-edition]', buy);
    const planCtaPriceEl = $('[data-plan-cta-price]', buy);
    const planOriginalEl = $('[data-plan-original]', buy);
    const planDiscountEl = $('[data-plan-discount]', buy);
    const planSavingsEl = $('[data-plan-savings]', buy);
    const orderPlanLineEl = $('[data-order-plan-line]', buy);
    const orderOriginalEl = $('[data-order-original]', buy);
    const orderDiscountEl = $('[data-order-discount]', buy);
    const orderTotalEl = $('[data-order-total]', buy);
    const orderFormulaEl = $('[data-order-formula]', buy);
    const payTotalEl = $('[data-pay-total]', buy);
    const payPlanLineEl = $('[data-pay-plan-line]', buy);
    const payOriginalLabelEl = $('[data-pay-original-label]', buy);
    const payOriginalEl = $('[data-pay-original]', buy);
    const payDiscountEl = $('[data-pay-discount]', buy);
    const payPayableEl = $('[data-pay-payable]', buy);
    const buyOrderLink = $('[data-buy-order-link]', buy);
    const buyOpening = $('[data-buy-opening]');
    const buyOpeningSpinner = $('[data-buy-opening-spinner]');
    const buyOpeningCheck = $('[data-buy-opening-check]');
    const buyOpeningTitle = $('[data-buy-opening-title]');
    const buyOpeningText = $('[data-buy-opening-text]');
    const buyOpeningActions = $('[data-buy-opening-actions]');
    const buyOpeningRetry = $('[data-buy-opening-retry]');
    const buyOpeningClose = $('[data-buy-opening-close]');
    const buySideLeft = $('[data-buy-side="left"]', buy);
    const buySideRight = $('[data-buy-side="right"]', buy);
    const sidePlanLineEl = $('[data-side-plan-line]', buy);
    const sideOriginalEl = $('[data-side-original]', buy);
    const sideDiscountEl = $('[data-side-discount]', buy);
    const sideTotalEl = $('[data-side-total]', buy);
    const sideFormulaEl = $('[data-side-formula]', buy);
    const triptychQuery = window.matchMedia('(min-width: 1360px)');
    const buyPlayback = $('.browser', buy);
    const BUY_SPEED = normalizeSpeed(PLAYBACK_SPEED.purchaseFlow, 1.6);

    const BUY_STEPS = [
      {
        title: '复制链接，无痕模式注册',
        desc: '必须用浏览器开无痕模式：复制链接 → 开浏览器 → 无痕模式 → 粘贴链接 → 核对链接；检查地址栏是否和链接一致，再扫码注册，注册成功后跟我说一下，我看一下是否关联了我的号。',
        tip: '不要直接用已登录账号的普通窗口；无痕模式能避免旧账号或缓存影响邀请关系。注册成功后先说一声，核对关联后再付款。',
        url: 'rivers.chaitin.cn/register?rc=' + INVITE_CODE
      },
      {
        title: '选择版本与年度套餐',
        desc: '登录后进入「雷池授权商店」，点「购买授权」，选「专业版 / 商业版 → 年度套餐」，再设置订阅时长和购买数量；右侧会按邀请优惠码 95 折实时试算，点「立即下单」会在新窗口打开购买页面。',
        tip: '点击 − / ＋ 调整订阅时长和购买数量；专业版与商业版都按邀请码 95 折试算，下单时仍要在第三步输入邀请码确认金额。',
        url: 'rivers.chaitin.cn/console/app/safeline-cloud'
      },
      {
        title: '填写邀请码，核对金额并支付',
        desc: '在订单页勾选推荐码并完整输入邀请码，确认金额从 ¥3,600.00 变成 ¥3,420.00，再点「确认订单」，按页面提示完成支付。',
        tip: '一定要看到金额变成 ¥3,420.00 再去支付；如果没变，先别付款。支付后按官方指引在雷池控制台激活授权。',
        url: 'rivers.chaitin.cn/console/order'
      }
    ];

    const BUY_SCENES = [
      { step: 0, duration: 5200 },
      { step: 0, duration: 6100 },
      { step: 1, duration: 6800 },
      { step: 2, duration: 8800 },
      { step: 2, duration: 5600 }
    ];

    const buyState = {
      scene: 0,
      auto: !reduceMotion,
      clickPaused: false,
      planHold: false,
      inView: false,
      elapsed: 0,
      raf: null,
      lastTick: 0,
      triptychLockTimer: 0
    };
    let buyOpeningTimer = 0;
    let buyOpeningHideTimer = 0;

    const planState = { edition: 'pro', years: 1, quantity: 1 };
    const PLAN_LIMITS = {
      years: { min: 1, max: 5 },
      quantity: { min: 1, max: 10 }
    };
    const PLAN_EDITIONS = {
      pro: { label: '专业版', yearPrice: 3600 },
      business: { label: '商业版', yearPrice: 17999 }
    };

    const activeBuyStep = () => BUY_SCENES[buyState.scene].step;
    const activeBuyStepData = () => BUY_STEPS[activeBuyStep()];
    const activeBuyScene = () => BUY_SCENES[buyState.scene];

    const formatPlanMoney = (value) => value.toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    const formatPlanWhole = (value) => value.toLocaleString('zh-CN');
    function updatePlanPricing() {
      const edition = PLAN_EDITIONS[planState.edition] || PLAN_EDITIONS.pro;
      const original = edition.yearPrice * planState.years * planState.quantity;
      const discount = original * 0.05;
      const total = original - discount;

      if (planYearsEl) planYearsEl.textContent = `${planState.years} 年`;
      if (planQuantityEl) planQuantityEl.textContent = `${planState.quantity} 套`;
      if (planSummaryEditionEl) planSummaryEditionEl.textContent = edition.label;
      if (planSummaryYearsEl) planSummaryYearsEl.textContent = `${planState.years} 年`;
      if (planSummaryQuantityEl) planSummaryQuantityEl.textContent = `${planState.quantity} 套`;
      if (planCtaPriceEl) planCtaPriceEl.textContent = formatPlanMoney(total);
      if (planOriginalEl) planOriginalEl.textContent = formatPlanWhole(original);
      if (planDiscountEl) planDiscountEl.textContent = `¥${formatPlanMoney(discount)}`;
      if (planSavingsEl) planSavingsEl.textContent = `¥${formatPlanMoney(discount)}`;

      if (orderPlanLineEl) orderPlanLineEl.textContent = `雷池授权商店 · ${edition.label} ${planState.years} 年 × ${planState.quantity}`;
      if (orderOriginalEl) orderOriginalEl.textContent = `¥${formatPlanMoney(original)}`;
      if (orderDiscountEl) orderDiscountEl.textContent = `立减 ¥${formatPlanMoney(discount)}（9.5 折）`;
      if (orderTotalEl) orderTotalEl.textContent = formatPlanMoney(total);
      if (orderFormulaEl) orderFormulaEl.textContent = `= ${formatPlanMoney(original)} − ${formatPlanMoney(discount)}`;

      if (payTotalEl) payTotalEl.textContent = `¥${formatPlanMoney(total)}`;
      if (payPlanLineEl) payPlanLineEl.textContent = `雷池${edition.label}授权 · ${planState.years} 年 × ${planState.quantity}`;
      if (payOriginalLabelEl) payOriginalLabelEl.textContent = `${edition.label} ${planState.years} 年`;
      if (payOriginalEl) payOriginalEl.textContent = `¥${formatPlanMoney(original)}`;
      if (payDiscountEl) payDiscountEl.textContent = `−¥${formatPlanMoney(discount)}`;
      if (payPayableEl) payPayableEl.textContent = `¥${formatPlanMoney(total)}`;

      if (sidePlanLineEl) sidePlanLineEl.textContent = `雷池授权商店 · ${edition.label} ${planState.years} 年 × ${planState.quantity}`;
      if (sideOriginalEl) sideOriginalEl.textContent = `¥${formatPlanMoney(original)}`;
      if (sideDiscountEl) sideDiscountEl.textContent = `立减 ¥${formatPlanMoney(discount)}（9.5 折）`;
      if (sideTotalEl) sideTotalEl.textContent = `¥${formatPlanMoney(total)}`;
      if (sideFormulaEl) sideFormulaEl.textContent = `= ${formatPlanMoney(original)} − ${formatPlanMoney(discount)}`;

      BUY_STEPS[1].desc = '登录后进入「雷池授权商店」，点「购买授权」，选「专业版 / 商业版 → 年度套餐」，再设置订阅时长和购买数量；右侧会按邀请优惠码 95 折实时试算，点「立即下单」会在新窗口打开购买页面。';
      BUY_STEPS[1].tip = '点击 − / ＋ 调整订阅时长和购买数量；专业版与商业版都按邀请码 95 折试算，下单时仍要在第三步输入邀请码确认金额。';
      BUY_STEPS[2].desc = `在订单页勾选推荐码并完整输入邀请码，确认金额从 ¥${formatPlanMoney(original)} 变成 ¥${formatPlanMoney(total)}，再点「确认订单」，按页面提示完成支付。`;
      BUY_STEPS[2].tip = `一定要看到金额变成 ¥${formatPlanMoney(total)} 再继续；如果没变，先别付款。支付后按官方指引在雷池控制台激活授权。`;

      if (activeBuyStep() === 2) {
        if (buyDescEl) buyDescEl.textContent = BUY_STEPS[2].desc;
        if (buyTipEl) buyTipEl.textContent = BUY_STEPS[2].tip;
      }

      planStepButtons.forEach((button) => {
        const field = button.dataset.planChange;
        const limits = PLAN_LIMITS[field];
        if (!limits) return;
        const delta = Number(button.dataset.planDelta);
        button.disabled = (delta < 0 && planState[field] <= limits.min)
          || (delta > 0 && planState[field] >= limits.max);
      });
    }

    function revealTriptych() {
      if (!triptychQuery.matches) return;
      if (buySideLeft) buySideLeft.classList.add('is-visible');
      if (buySideRight) buySideRight.classList.add('is-visible');
    }

    function clearTriptychLockTimer() {
      if (!buyState.triptychLockTimer) return;
      window.clearTimeout(buyState.triptychLockTimer);
      buyState.triptychLockTimer = 0;
    }

    function getBuyStepProgress(stepIndex) {
      let total = 0;
      let elapsed = 0;
      BUY_SCENES.forEach((scene, index) => {
        if (scene.step !== stepIndex) return;
        total += scene.duration;
        if (index < buyState.scene) {
          elapsed += scene.duration;
        } else if (index === buyState.scene) {
          elapsed += Math.min(buyState.elapsed, scene.duration);
        }
      });
      return total > 0 ? Math.min(elapsed / total, 1) : 0;
    }

    function updateBuyProgress() {
      const activeStep = activeBuyStep();
      buyProgressSteps.forEach((button, index) => {
        const active = index === activeStep;
        button.classList.toggle('is-active', active);
        button.classList.toggle('is-complete', index < activeStep);
        if (active) {
          button.setAttribute('aria-current', 'step');
        } else {
          button.removeAttribute('aria-current');
        }
        if (buyProgressFills[index]) {
          const progress = index < activeStep ? 1 : (index === activeStep ? getBuyStepProgress(index) : 0);
          buyProgressFills[index].style.transform = `scaleX(${progress})`;
        }
      });
    }

    function clearBuyRaf() {
      if (buyState.raf !== null) {
        window.cancelAnimationFrame(buyState.raf);
      }
      buyState.raf = null;
    }

    function buyCanPlay() {
      return !reduceMotion && buyState.auto && buyState.inView && !buyState.clickPaused;
    }

    function clearBuyOpeningTimers() {
      if (buyOpeningTimer) {
        window.clearTimeout(buyOpeningTimer);
        buyOpeningTimer = 0;
      }
      if (buyOpeningHideTimer) {
        window.clearTimeout(buyOpeningHideTimer);
        buyOpeningHideTimer = 0;
      }
    }

    function setBuyOpeningState(state) {
      if (!buyOpening) return;
      buyOpening.dataset.state = state;
      if (buyOpeningSpinner) buyOpeningSpinner.hidden = state !== 'opening';
      if (buyOpeningCheck) buyOpeningCheck.hidden = state !== 'opened';
      if (buyOpeningActions) buyOpeningActions.hidden = state === 'opening';
      if (buyOpeningRetry) buyOpeningRetry.hidden = state !== 'blocked';
      if (buyOpeningTitle) {
        buyOpeningTitle.textContent = state === 'opened'
          ? '购买页面已打开'
          : state === 'blocked'
            ? '新窗口被浏览器拦截'
            : '正在打开购买页面';
      }
      if (buyOpeningText) {
        buyOpeningText.textContent = state === 'opened'
          ? '本页第二步已保留，可返回继续操作。'
          : state === 'blocked'
            ? '请允许本站弹窗，然后重新打开购买页面。'
            : '请稍候，即将在新窗口打开雷池授权商店。';
      }
    }

    function hideBuyOpening() {
      clearBuyOpeningTimers();
      if (buyOpening) buyOpening.hidden = true;
    }

    function attemptBuyOpening() {
      if (!buyOpening || buyOpening.hidden) return;
      buyOpeningTimer = 0;
      const opened = window.open(PURCHASE_URL, '_blank');
      if (opened) {
        try {
          opened.opener = null;
        } catch (error) {
          /* The new tab may disallow opener access. */
        }
        setBuyOpeningState('opened');
        buyOpeningHideTimer = window.setTimeout(hideBuyOpening, 1800);
      } else {
        setBuyOpeningState('blocked');
      }
    }

    function openBuyPurchasePage() {
      if (!buyOpening) {
        window.open(PURCHASE_URL, '_blank');
        return;
      }
      if (!buyOpening.hidden) return;
      buyState.clickPaused = true;
      buyState.planHold = true;
      clearBuyRaf();
      syncBuyUi();
      clearBuyOpeningTimers();
      setBuyOpeningState('opening');
      buyOpening.hidden = false;
      buyOpeningTimer = window.setTimeout(attemptBuyOpening, reduceMotion ? 200 : 750);
    }

    function syncBuyUi() {
      const paused = !buyState.auto || buyState.clickPaused;
      const visuallyPaused = !reduceMotion && paused;
      const planHeld = buyState.planHold && activeBuyStep() === 1;
      const continueState = !buyState.auto || buyState.clickPaused;
      buy.classList.toggle('is-paused', visuallyPaused);
      if (buyStatusEl) {
        buyStatusEl.textContent = reduceMotion
          ? '手动演示'
          : buyState.auto
            ? (buyState.clickPaused
              ? (planHeld ? '已暂停 · 点继续恢复' : '已暂停 · 移出播放框继续')
              : '自动循环中')
            : '已暂停';
      }
      if (buyToggle) {
        buyToggle.setAttribute('aria-label', continueState ? '继续自动播放' : '暂停自动播放');
      }
      if (buyToggleText) buyToggleText.textContent = continueState ? '继续' : '暂停';
      if (buyToggleIcon) buyToggleIcon.setAttribute('href', continueState ? '#i-play' : '#i-pause');
    }

    function boostSceneAnimations(scene, rate) {
      if (!scene || reduceMotion || !(rate > 0)) return;
      const apply = () => {
        scene.getAnimations({ subtree: true }).forEach((animation) => {
          try {
            animation.playbackRate = rate;
          } catch (error) {
            /* Ignore animations that cannot be rate-adjusted. */
          }
        });
      };
      apply();
      window.requestAnimationFrame(apply);
    }

    function restartSceneAnimations(scene) {
      if (!scene || reduceMotion) return;
      scene.getAnimations({ subtree: true }).forEach((animation) => {
        try {
          animation.currentTime = 0;
          animation.play();
        } catch (error) {
          /* Ignore animations that cannot be restarted. */
        }
      });
    }

    function resetBuyProgress() {
      buy.classList.remove('is-playing');
      if (buyState.inView && !reduceMotion) {
        buy.classList.add('is-playing');
      }
      updateBuyProgress();
    }

    function startBuyClock() {
      if (!buyCanPlay() || buyState.raf !== null) return;
      buyState.lastTick = performance.now();
      buyState.raf = window.requestAnimationFrame(tickBuy);
    }

    function tickBuy(now) {
      buyState.raf = null;
      if (!buyCanPlay()) return;
      const scene = activeBuyScene();
      const delta = Math.min(Math.max(now - buyState.lastTick, 0), 120);
      buyState.lastTick = now;
      buyState.elapsed += delta * BUY_SPEED;
      updateBuyProgress();
      if (buyState.elapsed >= scene.duration) {
        const nextScene = (buyState.scene + 1) % buyScenes.length;
        setBuyScene(nextScene);
        return;
      }
      buyState.raf = window.requestAnimationFrame(tickBuy);
    }

    function setBuyScene(nextScene) {
      clearBuyRaf();
      clearTriptychLockTimer();
      const count = buyScenes.length;
      const target = ((nextScene % count) + count) % count;
      const previousScene = buyState.scene;
      const previousStep = BUY_SCENES[previousScene].step;
      const wasPlanHeld = buyState.planHold && previousStep === 1;
      buyState.scene = target;
      buyState.elapsed = 0;
      const step = activeBuyStepData();
      if (activeBuyStep() !== 1) {
        buyState.planHold = false;
        hideBuyOpening();
        if (wasPlanHeld && buyState.auto) buyState.clickPaused = false;
      }
      if (activeBuyStep() === 1 && triptychQuery.matches) {
        revealTriptych();
        if (buyState.auto) {
          buyState.planHold = true;
          if (!buyState.clickPaused) {
            buyState.triptychLockTimer = window.setTimeout(() => {
              buyState.triptychLockTimer = 0;
              if (!triptychQuery.matches || activeBuyStep() !== 1 || !buyState.auto) return;
              buyState.clickPaused = true;
              clearBuyRaf();
              syncBuyUi();
            }, reduceMotion ? 0 : 820);
          }
        }
      }

      buyScenes.forEach((scene, index) => {
        scene.hidden = index !== target;
      });

      if (buyTitleEl) buyTitleEl.textContent = step.title;
      if (buyDescEl) buyDescEl.textContent = step.desc;
      if (buyTipEl) buyTipEl.textContent = step.tip;
      if (buyUrlEl) buyUrlEl.textContent = step.url;

      resetBuyProgress();
      syncBuyUi();
      const activeScene = buyScenes[target];
      if (target === previousScene) restartSceneAnimations(activeScene);
      boostSceneAnimations(activeScene, BUY_SPEED);
      if (buyCanPlay()) startBuyClock();
    }

    function navigateBuyScene(sceneIndex) {
      setBuyScene(sceneIndex);
    }

    function setBuyAuto(enabled, options = {}) {
      clearTriptychLockTimer();
      buyState.auto = enabled;
      if (options.clearClickPause) {
        buyState.clickPaused = false;
        buyState.planHold = false;
        if (buyOpening && !buyOpening.hidden) hideBuyOpening();
      }
      if (!enabled) clearBuyRaf();
      syncBuyUi();
      if (!enabled) return;
      if (!buyState.inView) return;
      if (buy.classList.contains('is-playing')) {
        startBuyClock();
      } else {
        setBuyScene(buyState.scene);
      }
    }

    if (buyPrev) {
      buyPrev.addEventListener('click', () => navigateBuyScene(buyState.scene - 1));
    }

    if (buyNext) {
      buyNext.addEventListener('click', () => navigateBuyScene(buyState.scene + 1));
    }

    if (buyToggle) {
      buyToggle.addEventListener('click', () => {
        if (buyState.auto && buyState.clickPaused) {
          clearTriptychLockTimer();
          buyState.clickPaused = false;
          buyState.planHold = false;
          hideBuyOpening();
          syncBuyUi();
          if (buyCanPlay()) startBuyClock();
          return;
        }
        if (buyState.auto) {
          setBuyAuto(false);
        } else {
          setBuyAuto(true, { clearClickPause: true });
        }
      });
    }

    buyProgressSteps.forEach((button, index) => {
      button.addEventListener('click', () => {
        const target = BUY_SCENES.findIndex((scene) => scene.step === index);
        if (target >= 0) setBuyScene(target);
      });
    });

    planStepButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const field = button.dataset.planChange;
        const limits = PLAN_LIMITS[field];
        if (!limits) return;
        planState[field] = clamp(
          planState[field] + Number(button.dataset.planDelta),
          limits.min,
          limits.max
        );
        updatePlanPricing();
      });
    });

    planEditionButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const edition = button.dataset.planEdition;
        if (!PLAN_EDITIONS[edition]) return;
        planState.edition = edition;
        planEditionButtons.forEach((tab) => {
          const active = tab.dataset.planEdition === edition;
          tab.classList.toggle('is-active', active);
          tab.setAttribute('aria-selected', String(active));
        });
        updatePlanPricing();
      });
    });

    if (buyOrderLink) {
      buyOrderLink.addEventListener('click', (event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openBuyPurchasePage();
      });
    }

    if (buyOpeningRetry) {
      buyOpeningRetry.addEventListener('click', () => {
        if (!buyOpening || buyOpening.hidden) return;
        clearBuyOpeningTimers();
        setBuyOpeningState('opening');
        attemptBuyOpening();
      });
    }

    if (buyOpeningClose) {
      buyOpeningClose.addEventListener('click', () => {
        hideBuyOpening();
      });
    }

    if (buyPlayback) {
      buyPlayback.addEventListener('click', (event) => {
        if (event.target.closest('.buy-progress, .buy-invitebar, .buy-pause')) return;
        if (reduceMotion) return;
        buyState.clickPaused = true;
        if (activeBuyStep() === 1) buyState.planHold = true;
        clearBuyRaf();
        syncBuyUi();
      });
      buyPlayback.addEventListener('pointerleave', (event) => {
        if (event.pointerType && event.pointerType !== 'mouse') return;
        if (buyState.planHold && activeBuyStep() === 1) return;
        buyState.clickPaused = false;
        syncBuyUi();
        if (buyCanPlay()) startBuyClock();
      });
    }

    if (reduceMotion) {
      buy.classList.add('is-reduced');
      buyState.auto = false;
    }
    syncBuyUi();
    updatePlanPricing();
    setBuyScene(0);

    if ('IntersectionObserver' in window) {
      const buyObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const visible = entry.isIntersecting;
          if (visible === buyState.inView) return;
          buyState.inView = visible;
          if (visible) {
            buy.classList.add('is-ready');
            if (buyState.auto) {
              setBuyScene(buyState.scene);
            } else {
              syncBuyUi();
            }
          } else {
            clearBuyRaf();
            buy.classList.remove('is-playing');
          }
        });
      }, { threshold: 0.18 });
      buyObserver.observe(buy);
    } else {
      buyState.inView = true;
      buy.classList.add('is-ready');
      if (buyState.auto) setBuyScene(buyState.scene);
    }
  }

})();
