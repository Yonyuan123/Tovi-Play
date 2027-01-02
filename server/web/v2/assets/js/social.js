/* ==========================================================================
   Tovi Play 2.0 — Social, Full Auth + QR + MFA, Flagship Tovi AI (Ticket +
   Markdown + Thinking + Image Upload + Shared Threads), Profile/Author/Inbox,
   Claude Suspension, Credits/Calendar/BetaHub, Security 2FA/Email/QQBot/Guide/Legal
   ========================================================================== */
(function () {
  "use strict";
  const V2 = window.ToviV2;

  // ==================== 1. DEDICATED FLAGSHIP LOGIN PAGE (#/login) & MFA ====================
  let _loginReturnTo = "#/discover";
  let _activeLoginCleanup = null;

  function cleanupLoginResources() {
    if (typeof _activeLoginCleanup === "function") {
      try { _activeLoginCleanup(); } catch (_) {}
      _activeLoginCleanup = null;
    }
  }

  function openLoginSheet(opts) {
    const cur = String(window.location.hash || "#/discover");
    if (!cur.startsWith("#/login")) {
      _loginReturnTo = (opts && opts.returnTo) || cur || "#/discover";
    }
    const initTab = (opts && opts.tab) ? `?tab=${encodeURIComponent(opts.tab)}` : "";
    if (V2.closeDrawer) V2.closeDrawer();
    if (V2.closeSheet) V2.closeSheet();
    if (cur.startsWith("#/login")) {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } else {
      V2.navigate("#/login" + initTab);
    }
  }

  function renderLoginPage(stage, qs) {
    cleanupLoginResources();
    let tab = (qs && qs.get("tab")) || "token";
    if (!["token", "pwd", "qr"].includes(tab)) tab = "token";
    let mfaChallenge = null;
    let pollTimer = null;
    let qrStream = null;
    let qrRaf = null;
    let clockTimer = null;
    let mfaCountdownTimer = null;

    function stopTimersAndCam() {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      if (qrRaf) { cancelAnimationFrame(qrRaf); qrRaf = null; }
      if (qrStream) {
        try { qrStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
        qrStream = null;
      }
      if (mfaCountdownTimer) { clearInterval(mfaCountdownTimer); mfaCountdownTimer = null; }
    }

    _activeLoginCleanup = () => {
      stopTimersAndCam();
      if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
    };

    const fmtClock = () => {
      const d = new Date();
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    };

    const boundCount = (V2.state.watches || []).length;
    const isAddingWatch = V2.isAuthed();

    stage.innerHTML = `
      <section class="v2-auth-shell" aria-label="Tovi Play 登录与绑定手表">
        <!-- Left Architectural Brand Showcase -->
        <div class="v2-auth-showcase">
          <div>
            <div class="v2-auth-brand-top">
              <span class="v2-auth-eyebrow"><span class="v2-auth-live-dot"></span>Tovi Play 2.0</span>
              <span style="font-size:12px;font-weight:600;color:var(--ink-tertiary);">Watch ↔ Web 加密互联</span>
            </div>
            <h1 class="v2-auth-headline" style="margin-top:16px;">连接你的手表，<br/>开启全端主题与快应用生态</h1>
            <p class="v2-auth-lead">一次授权即可打通手表端与网页端：远端推送 RPK 与表盘字体、管理创作中心作品、参与签到活动并同步收藏。</p>
          </div>

          <div class="v2-auth-watch-stage" aria-hidden="true">
            <div class="v2-auth-watch">
              <div class="v2-auth-watch-crown"></div>
              <div class="v2-auth-watch-btn"></div>
              <div class="v2-auth-watch-oled">
                <div class="v2-aw-top">
                  <span id="v2-aw-clock">${fmtClock()}</span>
                  <span style="color:var(--accent);">● 在线</span>
                </div>
                <div class="v2-aw-mid">
                  <div class="v2-aw-ring" id="v2-aw-ring">
                    <img src="/assets/logo.svg" alt="" />
                  </div>
                  <div class="v2-aw-code" id="v2-aw-code">TOVI-PLAY</div>
                  <div class="v2-aw-sub" id="v2-aw-sub">等待网页发起授权</div>
                </div>
                <div class="v2-aw-pill" id="v2-aw-pill">手表端确认登录</div>
              </div>
            </div>
          </div>

          <div class="v2-auth-perks">
            <div class="v2-auth-perk">
              <div class="v2-auth-perk-ic">${V2.icon("watch", 17)}</div>
              <div>
                <div class="v2-auth-perk-t">手表令牌直连授权</div>
                <div class="v2-auth-perk-d">支持 8 位识别令牌与动态二维码，无需暴露主账号密码</div>
              </div>
            </div>
            <div class="v2-auth-perk">
              <div class="v2-auth-perk-ic">${V2.icon("sparkles", 17)}</div>
              <div>
                <div class="v2-auth-perk-t">云端资产双向同步</div>
                <div class="v2-auth-perk-d">推送收件箱、Credit 积分、收藏与多台手表切换无缝衔接</div>
              </div>
            </div>
            <div class="v2-auth-perk">
              <div class="v2-auth-perk-ic">${V2.icon("shield", 17)}</div>
              <div>
                <div class="v2-auth-perk-t">多重会话安全守护</div>
                <div class="v2-auth-perk-d">支持 2FA 动态口令、QQ 邮箱验证及随时远程一键注销</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Interactive Auth Card -->
        <div class="v2-auth-card">
          <div>
            <div class="v2-auth-card-top">
              <button type="button" class="v2-auth-back" id="v2-auth-back">${V2.icon("chev_left", 16)}<span>返回浏览</span></button>
              ${isAddingWatch ? `<span class="v2-auth-bound-pill">${V2.icon("check", 13)}已绑定 ${boundCount} 台手表</span>` : `<span style="font-size:12px;font-weight:600;color:var(--ink-tertiary);">访客可随时返回免费浏览</span>`}
            </div>

            <h2 class="v2-auth-title" id="v2-auth-h">${isAddingWatch ? "绑定新手表 / 切换账号" : "登录 Tovi Play"}</h2>
            <p class="v2-auth-sub" id="v2-auth-sub">选择任意一种方式安全连接你的小天才手表账号</p>

            <div class="v2-auth-tabs" id="v2-auth-tabs" role="tablist" aria-label="登录方式">
              <div class="v2-auth-tab-thumb" aria-hidden="true"></div>
              <button type="button" role="tab" class="v2-auth-tab" data-ltab="token" data-idx="0">${V2.icon("watch", 15)}<span>手表令牌</span></button>
              <button type="button" role="tab" class="v2-auth-tab" data-ltab="pwd" data-idx="1">${V2.icon("lock", 15)}<span>账号密码</span></button>
              <button type="button" role="tab" class="v2-auth-tab" data-ltab="qr" data-idx="2">${V2.icon("qr", 15)}<span>扫码绑定</span></button>
            </div>

            <div id="v2-login-body"></div>
          </div>

          <div class="v2-auth-foot">
            <div>
              登录或绑定即表示您已阅读并同意
              <button type="button" class="v2-auth-link" data-leg-open="terms">《用户服务协议》</button>
              与
              <button type="button" class="v2-auth-link" data-leg-open="privacy">《个人信息与未成年人隐私保护政策》</button>
            </div>
            <div class="v2-auth-foot-row">
              <span>需要旧版界面？随时可无损切换</span>
              <button type="button" class="v2-auth-classic" id="v2-auth-v1">${V2.icon("swap", 13)}<span>切回经典旧版 (v1)</span></button>
            </div>
          </div>
        </div>
      </section>
    `;

    const body = stage.querySelector("#v2-login-body");
    const tabsEl = stage.querySelector("#v2-auth-tabs");
    const awClock = stage.querySelector("#v2-aw-clock");
    const awCode = stage.querySelector("#v2-aw-code");
    const awSub = stage.querySelector("#v2-aw-sub");
    const awPill = stage.querySelector("#v2-aw-pill");
    const awRing = stage.querySelector("#v2-aw-ring");

    clockTimer = setInterval(() => {
      if (awClock) awClock.textContent = fmtClock();
    }, 15000);

    function syncWatchMockup(mode, customCode, customSub, customPill) {
      if (!awCode || !awSub || !awPill || !awRing) return;
      if (mode === "mfa") {
        awRing.innerHTML = V2.icon("shield", 24);
        awCode.textContent = "MFA · 2FA";
        awSub.textContent = customSub || "正在进行二次安全验证";
        awPill.textContent = "安全守护中";
      } else if (mode === "pwd") {
        awRing.innerHTML = V2.icon("lock", 22);
        awCode.textContent = "ACCOUNT";
        awSub.textContent = customSub || "账号 / 邮箱密码加密校验";
        awPill.textContent = "HTTPS 安全直连";
      } else if (mode === "qr") {
        awRing.innerHTML = V2.icon("qr", 24);
        awCode.textContent = "QR TICKET";
        awSub.textContent = customSub || "1 分钟动态防伪二维码";
        awPill.textContent = "扫码极速绑定";
      } else {
        awRing.innerHTML = `<img src="/assets/logo.svg" alt="" />`;
        awCode.textContent = customCode || "XXXX-XXXX";
        awSub.textContent = customSub || "手表「我的 → 绑定网页」";
        awPill.textContent = customPill || "手表端确认登录";
      }
    }

    async function completeAuth(watchObj, sessionToken) {
      cleanupLoginResources();
      V2.upsertWatch(watchObj, sessionToken);
      V2.toast("登录并绑定手表成功！");
      await V2.refreshSession();
      const target = (_loginReturnTo && !_loginReturnTo.startsWith("#/login")) ? _loginReturnTo : "#/discover";
      V2.navigate(target);
    }

    function enterInlineMfa(challenge) {
      stopTimersAndCam();
      mfaChallenge = challenge;
      if (tabsEl) tabsEl.style.display = "none";
      syncWatchMockup("mfa");
      const hasEmail = Boolean(challenge.requireEmail || challenge.maskedEmail || challenge.emailMasked || challenge.hasEmail || (Array.isArray(challenge.methods) && challenge.methods.includes("email")));
      const hasTotp = Boolean(challenge.requireTotp || challenge.has2fa || challenge.totpEnabled || (Array.isArray(challenge.methods) && challenge.methods.includes("totp")));
      const maskedEm = challenge.maskedEmail || challenge.emailMasked || "";

      body.innerHTML = `
        <div class="v2-auth-mfa-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px;color:var(--ink-primary);">
              <span style="color:var(--accent-ink);display:inline-flex;">${V2.icon("shield", 18)}</span>
              <span>安全二次验证 (MFA)</span>
            </div>
            <button type="button" class="v2-auth-back" id="v2-mfa-back" style="height:28px;font-size:12px;">返回重选</button>
          </div>
          <p style="margin:0;font-size:13px;color:var(--ink-secondary);line-height:1.55;">${V2.esc(challenge.watchName ? `账号「${challenge.watchName}」已开启安全保护，请完成以下验证。` : "该手表账号已开启安全保护，请完成以下验证以继续登录。")}</p>
          ${hasEmail ? `
            <div class="v2-field">
              <label class="v2-label">QQ 邮箱验证码${maskedEm ? ` (${V2.esc(maskedEm)})` : ""}</label>
              <div style="display:flex;gap:8px;">
                <input class="v2-input" id="v2-mfa-ecode" placeholder="6 位邮箱验证码" maxlength="8" inputmode="numeric" autocomplete="one-time-code" style="flex:1;" />
                <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-mfa-esend" style="white-space:nowrap;">发送验证码</button>
              </div>
            </div>
          ` : ""}
          ${hasTotp || !hasEmail ? `
            <div class="v2-field">
              <label class="v2-label">2FA 动态口令（验证器 6 位数字）</label>
              <input class="v2-input" id="v2-mfa-tcode" placeholder="输入 6 位 TOTP 口令" maxlength="8" inputmode="numeric" autocomplete="one-time-code" />
            </div>
          ` : ""}
          <div id="v2-mfa-stat" class="v2-auth-status"></div>
          <button type="button" class="v2-btn v2-btn-primary v2-btn-block v2-auth-cta" id="v2-mfa-ok">${V2.icon("check", 17)}<span>验证并完成登录</span></button>
        </div>
      `;

      body.querySelector("#v2-mfa-back").onclick = () => {
        mfaChallenge = null;
        if (tabsEl) tabsEl.style.display = "";
        drawTab();
      };
      const sendBtn = body.querySelector("#v2-mfa-esend");
      if (sendBtn) {
        sendBtn.onclick = async () => {
          sendBtn.disabled = true;
          const r = await V2.api("/api/v1/watch/bind/email-send", { method: "POST", body: JSON.stringify({ challengeId: challenge.challengeId }) });
          V2.toast(r.ok ? "验证码已发送至绑定邮箱" : ((r.data && r.data.error) || "发送失败"));
          let sec = 30;
          sendBtn.textContent = `${sec}s 后重发`;
          mfaCountdownTimer = setInterval(() => {
            sec -= 1;
            if (sec <= 0) {
              clearInterval(mfaCountdownTimer);
              mfaCountdownTimer = null;
              sendBtn.disabled = false;
              sendBtn.textContent = "发送验证码";
            } else {
              sendBtn.textContent = `${sec}s 后重发`;
            }
          }, 1000);
        };
      }
      const doMfaVerify = async () => {
        const okBtn = body.querySelector("#v2-mfa-ok");
        const stEl = body.querySelector("#v2-mfa-stat");
        const emailCode = (body.querySelector("#v2-mfa-ecode") && body.querySelector("#v2-mfa-ecode").value.trim()) || "";
        const totpCode = (body.querySelector("#v2-mfa-tcode") && body.querySelector("#v2-mfa-tcode").value.trim()) || "";
        if (!emailCode && !totpCode) { V2.toast("请输入验证码"); return; }
        okBtn.disabled = true;
        stEl.className = "v2-auth-status";
        const r = await V2.api("/api/v1/watch/bind/verify", {
          method: "POST",
          body: JSON.stringify({ challengeId: challenge.challengeId, emailCode, totpCode, code: totpCode || emailCode })
        });
        okBtn.disabled = false;
        if (r.ok && r.data && r.data.watch) {
          completeAuth(r.data.watch, r.data.sessionToken || "");
        } else {
          const msg = (r.data && r.data.error) || "验证码错误或已过期";
          stEl.className = "v2-auth-status show is-error";
          stEl.textContent = msg;
          V2.toast(msg);
        }
      };
      body.querySelector("#v2-mfa-ok").onclick = doMfaVerify;
      body.querySelectorAll("input").forEach((inp) => {
        inp.addEventListener("keydown", (e) => { if (e.key === "Enter") doMfaVerify(); });
      });
    }

    function drawTab() {
      stopTimersAndCam();
      const idx = tab === "pwd" ? 1 : (tab === "qr" ? 2 : 0);
      if (tabsEl) {
        tabsEl.style.display = "";
        tabsEl.style.setProperty("--tab-idx", String(idx));
        tabsEl.querySelectorAll("[data-ltab]").forEach((b) => {
          const on = b.dataset.ltab === tab;
          b.classList.toggle("active", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
      }

      if (tab === "token") {
        syncWatchMockup("token");
        body.innerHTML = `
          <div class="v2-auth-panel">
            <div class="v2-auth-steps">
              <span class="v2-auth-step"><span class="v2-auth-step-n">1</span>手表打开 Tovi Play</span>
              <span class="v2-auth-step"><span class="v2-auth-step-n">2</span>进入「我的 → 绑定网页」</span>
              <span class="v2-auth-step"><span class="v2-auth-step-n">3</span>手表点击「同意登录」</span>
            </div>
            <div class="v2-field">
              <label class="v2-label" for="v2-lt-tok">8 位手表识别令牌</label>
              <input class="v2-input v2-auth-tok-input" id="v2-lt-tok" placeholder="ABCD - 1234" maxlength="11" autocomplete="off" spellcheck="false" />
            </div>
            <div id="v2-lt-stat" class="v2-auth-status"></div>
            <button type="button" class="v2-btn v2-btn-primary v2-btn-block v2-auth-cta" id="v2-lt-go">
              ${V2.icon("watch", 17)}<span>向手表发送登录确认</span>
            </button>
          </div>
        `;
        const tokInp = body.querySelector("#v2-lt-tok");
        const stEl = body.querySelector("#v2-lt-stat");
        const goBtn = body.querySelector("#v2-lt-go");

        tokInp.addEventListener("input", () => {
          const raw = V2.normalizeTok(tokInp.value);
          const fmt = raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
          if (tokInp.value !== fmt) tokInp.value = fmt;
          syncWatchMockup("token", fmt || "XXXX-XXXX", raw.length === 8 ? "点击下方发送授权" : "手表「我的 → 绑定网页」");
        });

        const sendReq = async () => {
          stopTimersAndCam();
          const tok = V2.normalizeTok(tokInp.value);
          if (tok.length !== 8) {
            V2.toast("请输入完整的 8 位手表识别令牌");
            tokInp.focus();
            return;
          }
          goBtn.disabled = true;
          const fmtTok = `${tok.slice(0, 4)}-${tok.slice(4)}`;
          syncWatchMockup("token", fmtTok, "请在手表端点击同意", "等待手表确认…");
          stEl.className = "v2-auth-status show";
          stEl.innerHTML = `<span>已向手表发送授权请求，请确保手表已打开 Tovi Play 并点击「确认授权登录」…</span><button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-lt-cancel" style="flex-shrink:0;">取消</button>`;
          stEl.querySelector("#v2-lt-cancel").onclick = () => {
            stopTimersAndCam();
            goBtn.disabled = false;
            stEl.className = "v2-auth-status";
            syncWatchMockup("token", fmtTok);
          };

          const r = await V2.api("/api/v1/auth/watch-login/request", { method: "POST", body: JSON.stringify({ token: tok }) });
          if (!r.ok || !r.data || !r.data.reqId) {
            goBtn.disabled = false;
            stEl.className = "v2-auth-status show is-error";
            stEl.textContent = (r.data && r.data.error) || "发送授权失败，请检查令牌是否正确";
            syncWatchMockup("token", fmtTok, "发送授权失败");
            return;
          }
          const reqId = r.data.reqId;
          pollTimer = setInterval(async () => {
            const p = await V2.api(`/api/v1/auth/watch-login/poll?reqId=${encodeURIComponent(reqId)}&token=${encodeURIComponent(tok)}`);
            const d = p.data || {};
            if (d.status === "pending") {
              if (d.message && stEl.firstChild) stEl.firstChild.textContent = d.message;
              return;
            }
            if (d.requireAuth && d.challengeId) {
              enterInlineMfa(d);
            } else if (d.ok && d.status === "approved") {
              completeAuth(d.watch || { token: tok, alias: "我的手表" }, d.sessionToken || "");
            } else if (d.status === "rejected" || d.status === "expired") {
              stopTimersAndCam();
              goBtn.disabled = false;
              stEl.className = "v2-auth-status show is-error";
              stEl.textContent = d.error || (d.status === "rejected" ? "手表已拒绝本次登录" : "授权已超时，请确保手表打开 Tovi Play 后重试");
              syncWatchMockup("token", fmtTok, d.status === "rejected" ? "手表已拒绝登录" : "授权超时，请重试");
            }
          }, 1600);
        };
        goBtn.onclick = sendReq;
        tokInp.addEventListener("keydown", (e) => { if (e.key === "Enter") sendReq(); });
      } else if (tab === "pwd") {
        syncWatchMockup("pwd");
        body.innerHTML = `
          <div class="v2-auth-panel">
            <div class="v2-field">
              <label class="v2-label" for="v2-lp-acc">登录账号 / 已验证邮箱 / 手表令牌</label>
              <input class="v2-input" id="v2-lp-acc" placeholder="输入自定义账号、绑定邮箱或 8 位令牌" autocomplete="username" />
            </div>
            <div class="v2-field">
              <label class="v2-label" for="v2-lp-pwd">登录密码</label>
              <div class="v2-auth-pwd-wrap">
                <input type="password" class="v2-input" id="v2-lp-pwd" placeholder="输入账号密码" autocomplete="current-password" />
                <button type="button" class="v2-auth-eye" id="v2-lp-eye" aria-label="显示或隐藏密码">${V2.icon("eye", 17)}</button>
              </div>
            </div>
            <div id="v2-lp-stat" class="v2-auth-status"></div>
            <button type="button" class="v2-btn v2-btn-primary v2-btn-block v2-auth-cta" id="v2-lp-go">
              ${V2.icon("lock", 17)}<span>安全登录</span>
            </button>
          </div>
        `;
        const accInp = body.querySelector("#v2-lp-acc");
        const pwdInp = body.querySelector("#v2-lp-pwd");
        const eyeBtn = body.querySelector("#v2-lp-eye");
        const stEl = body.querySelector("#v2-lp-stat");
        const goBtn = body.querySelector("#v2-lp-go");

        eyeBtn.onclick = () => {
          const showing = pwdInp.type === "text";
          pwdInp.type = showing ? "password" : "text";
          eyeBtn.innerHTML = V2.icon(showing ? "eye" : "eye_off", 17);
        };

        const doPwdLogin = async () => {
          const account = accInp.value.trim();
          const password = pwdInp.value;
          if (!account || !password) { V2.toast("请填写账号和密码"); return; }
          goBtn.disabled = true;
          stEl.className = "v2-auth-status";
          const r = await V2.api("/api/v1/auth/password-login", { method: "POST", body: JSON.stringify({ account, password }) });
          const d = r.data || {};
          goBtn.disabled = false;
          if (d.requireAuth && d.challengeId) {
            enterInlineMfa(d);
          } else if (r.ok && d.watch && d.watch.token) {
            completeAuth(d.watch, d.sessionToken || "");
          } else {
            const msg = d.error || "登录失败，请核对账号密码";
            stEl.className = "v2-auth-status show is-error";
            stEl.textContent = msg;
            V2.toast(msg);
          }
        };
        goBtn.onclick = doPwdLogin;
        accInp.addEventListener("keydown", (e) => { if (e.key === "Enter") pwdInp.focus(); });
        pwdInp.addEventListener("keydown", (e) => { if (e.key === "Enter") doPwdLogin(); });
      } else {
        syncWatchMockup("qr");
        body.innerHTML = `
          <div class="v2-auth-panel">
            <div class="v2-auth-qr-stage" id="v2-qr-stage">
              <video id="v2-qr-vid" class="v2-auth-qr-vid" autoplay playsinline webkit-playsinline="true" x5-playsinline="true" x5-video-player-type="h5" muted></video>
              <div class="v2-auth-qr-reticle" aria-hidden="true"><div class="v2-auth-qr-line"></div></div>
              <div class="v2-auth-qr-ph">
                <div style="width:48px;height:48px;border-radius:14px;background:var(--accent-soft);color:var(--accent-ink);display:inline-flex;align-items:center;justify-content:center;margin-bottom:6px;">${V2.icon("qr", 24)}</div>
                <div style="font-size:14px;font-weight:700;color:var(--ink-primary);">扫描手表 1 分钟动态二维码</div>
                <div style="font-size:12.5px;color:var(--ink-secondary);max-width:300px;line-height:1.5;margin-top:3px;">开启浏览器摄像头实时识别；若内置浏览器限制摄像头，可直接用「系统相机拍照扫码」。</div>
              </div>
            </div>
            <div id="v2-qr-stat" class="v2-auth-status"></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="v2-btn v2-btn-primary v2-auth-cta" id="v2-qr-cam" style="flex:1;min-width:150px;">${V2.icon("qr", 17)}<span>开启摄像头扫码</span></button>
              <label class="v2-btn v2-btn-tonal v2-auth-cta" style="cursor:pointer;flex:1;min-width:150px;">
                ${V2.icon("image", 17)}<span>系统相机拍照扫码</span>
                <input type="file" id="v2-qr-cap" accept="image/*" capture="environment" class="hidden" />
              </label>
            </div>
            <label class="v2-btn v2-btn-subtle v2-btn-sm v2-btn-block" style="cursor:pointer;">
              ${V2.icon("image", 16)}<span>从相册选择二维码图片识别</span>
              <input type="file" id="v2-qr-img" accept="image/*" class="hidden" />
            </label>
          </div>
        `;

        const qrStage = body.querySelector("#v2-qr-stage");
        const vid = body.querySelector("#v2-qr-vid");
        const st = body.querySelector("#v2-qr-stat");
        const camBtn = body.querySelector("#v2-qr-cam");

        async function submitQrText(raw) {
          const s = String(raw || "").trim();
          const m1 = /[?&]qrb=([A-Za-z0-9_-]{8,48})/i.exec(s);
          const m2 = /TOVIQR:[A-Za-z0-9-]+:([A-Za-z0-9_-]{8,48})/i.exec(s);
          const ticket = m1 ? decodeURIComponent(m1[1]) : (m2 ? m2[1] : s);
          if (!ticket) { V2.toast("未识别到有效绑定二维码"); return; }
          stopTimersAndCam();
          if (qrStage) qrStage.classList.remove("live");
          st.className = "v2-auth-status show";
          st.textContent = "已识别二维码，正在校验绑定票据…";
          const r = await V2.api("/api/v1/watch/bind", { method: "POST", body: JSON.stringify({ qrTicket: ticket }) });
          const d = r.data || {};
          if (d.requireAuth && d.challengeId) enterInlineMfa(d);
          else if (r.ok && d.watch) completeAuth(d.watch, d.sessionToken || "");
          else {
            const msg = d.error || "二维码已过期或无效，请在手表刷新重试";
            st.className = "v2-auth-status show is-error";
            st.textContent = msg;
            V2.toast(msg);
          }
        }

        function getUserMediaCompat(constraints) {
          if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
            return navigator.mediaDevices.getUserMedia(constraints);
          }
          const legacy = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia || navigator.msGetUserMedia;
          if (typeof legacy === "function") {
            return new Promise((resolve, reject) => legacy.call(navigator, constraints, resolve, reject));
          }
          return Promise.reject(Object.assign(new Error("NO_GUM_API"), { name: "NotSupportedError" }));
        }

        async function acquireCameraStream() {
          if (window.isSecureContext === false && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
            throw Object.assign(new Error("INSECURE_CONTEXT"), { name: "SecurityError" });
          }
          const attempts = [
            { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
            { video: { facingMode: "environment" }, audio: false },
            { video: true, audio: false }
          ];
          let lastErr = null;
          for (let i = 0; i < attempts.length; i++) {
            try {
              return await getUserMediaCompat(attempts[i]);
            } catch (err) {
              lastErr = err;
              const nm = (err && err.name) || "";
              if (nm === "NotAllowedError" || nm === "PermissionDeniedError" || nm === "SecurityError" || nm === "NotSupportedError") {
                throw err;
              }
            }
          }
          if (navigator.mediaDevices && typeof navigator.mediaDevices.enumerateDevices === "function") {
            try {
              const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
              devs.sort((a, b) => (/back|rear|environment/i.test(b.label) ? 1 : 0) - (/back|rear|environment/i.test(a.label) ? 1 : 0));
              for (let j = 0; j < devs.length; j++) {
                try {
                  return await getUserMediaCompat({ video: { deviceId: { exact: devs[j].deviceId } }, audio: false });
                } catch (err2) { lastErr = err2; }
              }
            } catch (_) {}
          }
          throw lastErr || new Error("CAMERA_OPEN_FAILED");
        }

        function formatCameraError(err) {
          const nm = (err && err.name) || "";
          if (nm === "SecurityError") return "摄像头权限仅在 HTTPS 安全连接下可用，请使用 https://play.tovistudio.top 访问。";
          if (nm === "NotAllowedError" || nm === "PermissionDeniedError") return "浏览器已拒绝摄像头权限：请在地址栏左侧锁图标或系统设置中允许本站使用「相机」，或直接点击「系统相机拍照扫码」。";
          if (nm === "NotFoundError" || nm === "DevicesNotFoundError") return "未检测到可用摄像头，请使用「系统相机拍照扫码」或切换手表令牌登录。";
          if (nm === "NotReadableError" || nm === "TrackStartError") return "摄像头正被其他应用占用或系统初始化失败，请关闭占用相机的程序后重试，或点击「系统相机拍照扫码」。";
          if (nm === "NotSupportedError") return "当前内置浏览器未开放实时摄像头接口，请直接点击「系统相机拍照扫码」或改用系统浏览器打开。";
          return `无法开启摄像头（${nm || "权限或镜头不兼容"}），可点击重试或改用「系统相机拍照扫码」。`;
        }

        camBtn.onclick = async () => {
          stopTimersAndCam();
          st.className = "v2-auth-status show";
          st.textContent = "正在向系统申请摄像头权限，请在弹窗中点击「允许」…";
          camBtn.disabled = true;
          try {
            qrStream = await acquireCameraStream();
            vid.muted = true;
            vid.autoplay = true;
            vid.playsInline = true;
            vid.setAttribute("playsinline", "true");
            vid.setAttribute("webkit-playsinline", "true");
            qrStage.classList.add("live");
            vid.srcObject = qrStream;
            try { await vid.play(); } catch (_) {}
            st.className = "v2-auth-status show";
            st.textContent = "摄像头已开启，请将手表屏幕上的动态二维码对准扫描框…";
            camBtn.disabled = false;
            camBtn.innerHTML = `${V2.icon("refresh", 17)}<span>重新对焦 / 重开摄像头</span>`;
            const cv = document.createElement("canvas");
            const ctx = cv.getContext("2d", { willReadFrequently: true });
            const tick = () => {
              if (!qrStream) return;
              if (vid.readyState >= 2 && vid.videoWidth > 0 && window.jsQR) {
                cv.width = vid.videoWidth;
                cv.height = vid.videoHeight;
                ctx.drawImage(vid, 0, 0, cv.width, cv.height);
                const imgData = ctx.getImageData(0, 0, cv.width, cv.height);
                const hit = window.jsQR(imgData.data, cv.width, cv.height);
                if (hit && hit.data) { submitQrText(hit.data); return; }
              }
              qrRaf = requestAnimationFrame(tick);
            };
            qrRaf = requestAnimationFrame(tick);
          } catch (err) {
            stopTimersAndCam();
            qrStage.classList.remove("live");
            st.className = "v2-auth-status show is-error";
            st.textContent = formatCameraError(err);
            camBtn.disabled = false;
          }
        };

        function decodeFileQr(ev) {
          const f = ev.target.files && ev.target.files[0];
          ev.target.value = "";
          if (!f) return;
          if (!window.jsQR) { V2.toast("二维码解析器未就绪"); return; }
          const im = new Image();
          const objUrl = URL.createObjectURL(f);
          im.onload = () => {
            const maxSide = 1280;
            const scale = Math.min(1, maxSide / Math.max(im.width || 1, im.height || 1));
            const cv = document.createElement("canvas");
            cv.width = Math.max(1, Math.round(im.width * scale));
            cv.height = Math.max(1, Math.round(im.height * scale));
            const ctx = cv.getContext("2d");
            ctx.drawImage(im, 0, 0, cv.width, cv.height);
            const hit = window.jsQR(ctx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
            URL.revokeObjectURL(objUrl);
            if (hit && hit.data) submitQrText(hit.data);
            else V2.toast("未能识别出二维码，请确保手表二维码清晰完整后重试");
          };
          im.onerror = () => { URL.revokeObjectURL(objUrl); V2.toast("图片读取失败"); };
          im.src = objUrl;
        }
        body.querySelector("#v2-qr-img").onchange = decodeFileQr;
        body.querySelector("#v2-qr-cap").onchange = decodeFileQr;
      }
    }

    stage.querySelector("#v2-auth-back").onclick = () => {
      cleanupLoginResources();
      const target = (_loginReturnTo && !_loginReturnTo.startsWith("#/login")) ? _loginReturnTo : "#/discover";
      V2.navigate(target);
    };
    stage.querySelector("#v2-auth-v1").onclick = () => V2.switchToClassicV1();
    stage.querySelectorAll("[data-ltab]").forEach((b) => {
      b.onclick = () => {
        if (mfaChallenge) return;
        tab = b.dataset.ltab;
        drawTab();
      };
    });
    stage.querySelectorAll("[data-leg-open]").forEach((b) => { b.onclick = () => V2.openLegal(b.dataset.legOpen); });
    drawTab();
  }

  // Unified MFA Verification Sheet (FIXED: exact backend fields requireEmail, maskedEmail, requireTotp!)
  function openMfaSheet(challenge) {
    const hasEmail = Boolean(challenge.requireEmail || challenge.maskedEmail || challenge.emailMasked || challenge.hasEmail || (Array.isArray(challenge.methods) && challenge.methods.includes("email")));
    const hasTotp = Boolean(challenge.requireTotp || challenge.has2fa || challenge.totpEnabled || (Array.isArray(challenge.methods) && challenge.methods.includes("totp")));
    const maskedEm = challenge.maskedEmail || challenge.emailMasked || "";
    V2.openSheet({
      title: "安全二次验证 (MFA)",
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <p style="margin:0;font-size:13.5px;color:var(--ink-secondary);">${V2.esc(challenge.watchName ? `账号「${challenge.watchName}」已开启安全保护，请完成以下验证。` : "该手表账号已开启安全保护，请完成以下验证以继续登录。")}</p>
          ${hasEmail ? `
            <div class="v2-field">
              <label class="v2-label">QQ 邮箱验证码${maskedEm ? ` (${V2.esc(maskedEm)})` : ""}</label>
              <div style="display:flex;gap:8px;">
                <input class="v2-input" id="v2-mfa-ecode" placeholder="6 位邮箱验证码" maxlength="8" />
                <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-mfa-esend">发送验证码</button>
              </div>
            </div>
          ` : ""}
          ${hasTotp || !hasEmail ? `
            <div class="v2-field">
              <label class="v2-label">2FA 动态口令（验证器 6 位数字）</label>
              <input class="v2-input" id="v2-mfa-tcode" placeholder="输入 6 位 TOTP 口令" maxlength="8" />
            </div>
          ` : ""}
        </div>
      `,
      footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-mfa-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-mfa-ok">验证并登录</button>`,
      onMount: (sh) => {
        sh.querySelector("#v2-mfa-no").onclick = V2.closeSheet;
        const sendBtn = sh.querySelector("#v2-mfa-esend");
        if (sendBtn) {
          sendBtn.onclick = async () => {
            sendBtn.disabled = true;
            const r = await V2.api("/api/v1/watch/bind/email-send", { method: "POST", body: JSON.stringify({ challengeId: challenge.challengeId }) });
            V2.toast(r.ok ? "验证码已发送至绑定邮箱" : ((r.data && r.data.error) || "发送失败"));
            setTimeout(() => { sendBtn.disabled = false; }, 30000);
          };
        }
        sh.querySelector("#v2-mfa-ok").onclick = async () => {
          const emailCode = (sh.querySelector("#v2-mfa-ecode") && sh.querySelector("#v2-mfa-ecode").value.trim()) || "";
          const totpCode = (sh.querySelector("#v2-mfa-tcode") && sh.querySelector("#v2-mfa-tcode").value.trim()) || "";
          const r = await V2.api("/api/v1/watch/bind/verify", {
            method: "POST",
            body: JSON.stringify({ challengeId: challenge.challengeId, emailCode, totpCode, code: totpCode || emailCode })
          });
          if (r.ok && r.data && r.data.watch) {
            V2.upsertWatch(r.data.watch, r.data.sessionToken || "");
            V2.closeSheet();
            V2.toast("安全验证通过，登录成功！");
            await V2.refreshSession();
            window.dispatchEvent(new HashChangeEvent("hashchange"));
          } else {
            V2.toast((r.data && r.data.error) || "验证码错误或已过期");
          }
        };
      }
    });
  }

  // ==================== 2. AVATAR QUICK MENU DRAWER (In-Place Theme Updates, Zero Rebuild Flicker) ====================
  function openAvatarDrawer() {
    const p = V2.state.profile;
    const authed = V2.isAuthed();
    const prefs = V2.getThemePrefs();

    V2.openDrawer({
      bottomMobile: true,
      bodyHtml: `
        <div style="padding:18px 20px;border-bottom:1px solid var(--divider);display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <div style="display:flex;align-items:center;gap:14px;min-width:0;">
            ${V2.renderAvatar({ url: p && p.avatarUrl, fallback: p && p.avatarUrlFallback, headframeUrl: p && p.headframeUrl, size: 44 })}
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                <span style="font-weight:700;font-size:15.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(authed ? ((p && p.nickname) || "已绑定手表") : "未登录访客")}</span>
                ${authed ? V2.renderVBadge(p && p.badge, true) : ""}
              </div>
              <div style="font-size:12.5px;color:var(--ink-secondary);">${authed ? `令牌 ${V2.formatTok(V2.state.activeToken)} · ${V2.state.credits} Credit` : "绑定手表解锁推送与创作"}</div>
            </div>
          </div>
          <button type="button" class="v2-icon-btn" id="v2-dr-x">${V2.icon("close")}</button>
        </div>

        <div style="flex:1;overflow-y:auto;padding:12px 14px;">
          ${!authed ? `<button type="button" class="v2-btn v2-btn-primary v2-btn-block" id="v2-dr-login" style="margin-bottom:14px;">${V2.icon("watch", 18)}<span>绑定 / 登录手表</span></button>` : ""}

          <div class="v2-list-card">
            ${authed ? `<button type="button" class="v2-row-btn" data-dr-go="#/profile"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("user", 18)}<b>个人主页、收藏与推送箱</b></span>${V2.icon("chev_right", 16)}</button>` : ""}
            <button type="button" class="v2-row-btn" data-dr-go="#/console"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("studio", 18)}<b>Play Console 创作中心</b></span>${V2.icon("chev_right", 16)}</button>
            <button type="button" class="v2-row-btn" data-dr-go="#/events"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("sparkles", 18)}<b>活动中心与节日福利</b></span><span class="v2-vbadge green">NEW</span></button>
            <button type="button" class="v2-row-btn" data-dr-go="#/credits"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("coin", 18)}<b>签到日历与 Credit 积分</b></span><span class="tabular" style="font-size:13px;color:var(--accent-ink);font-weight:700;">${V2.state.credits} C</span></button>
            <button type="button" class="v2-row-btn" data-dr-go="#/messages"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("bell", 18)}<b>消息、催更与官方公告</b></span>${V2.state.unreadCount > 0 ? `<span class="v2-vbadge" style="background:var(--danger-soft);color:var(--danger);">${V2.state.unreadCount} 未读</span>` : V2.icon("chev_right", 16)}</button>
            <button type="button" class="v2-row-btn" data-dr-go="#/apply"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("award", 18)}<b>开发者认证与子管理招募</b></span>${V2.icon("chev_right", 16)}</button>
            <button type="button" class="v2-row-btn" data-dr-go="#/legal"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("shield", 18)}<b>法律与合规中心（10 份协议）</b></span>${V2.icon("chev_right", 16)}</button>
            <button type="button" class="v2-row-btn" data-dr-go="#/settings"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("settings", 18)}<b>设置、安全 2FA 与指南</b></span>${V2.icon("chev_right", 16)}</button>
          </div>

          <div class="v2-card" style="padding:14px;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
              <span style="font-size:13.5px;font-weight:700;">外观主题</span>
              <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-dr-dark">${V2.icon(prefs.isDark ? "sun" : "moon", 16)}<span id="v2-dr-dark-lbl">${prefs.isDark ? "切浅色" : "切深色"}</span></button>
            </div>
            <div class="v2-accent-dots">
              ${[
                ["emerald", "翡翠绿", "#01875F"],
                ["vermilion", "Tovi 红", "#D84326"],
                ["blue", "苹果蓝", "#0071E3"],
                ["graphite", "石墨黑", "#1D1D1F"]
              ].map(([id, lbl, col]) => `<button type="button" class="v2-accent-dot ${prefs.accent === id ? "active" : ""}" data-dr-acc="${id}"><span class="v2-swatch" style="background:${col}"></span>${lbl}</button>`).join("")}
            </div>
          </div>

          <button type="button" class="v2-btn v2-btn-outline v2-btn-block" id="v2-dr-v1" style="margin-top:4px;">
            ${V2.icon("swap", 17)}<span>一键切回经典旧版 (v1)</span>
          </button>
        </div>
      `,
      onMount: (dr) => {
        dr.querySelector("#v2-dr-x").onclick = V2.closeDrawer;
        const lb = dr.querySelector("#v2-dr-login");
        if (lb) lb.onclick = () => { V2.closeDrawer(); openLoginSheet(); };
        dr.querySelectorAll("[data-dr-go]").forEach((b) => {
          b.onclick = () => { V2.closeDrawer(); V2.navigate(b.dataset.drGo); };
        });
        dr.querySelector("#v2-dr-dark").onclick = () => {
          const cur = V2.getThemePrefs();
          V2.applyTheme(cur.isDark ? "light" : "dark", cur.accent);
          const nextDark = V2.getThemePrefs().isDark;
          const db = dr.querySelector("#v2-dr-dark");
          if (db) db.innerHTML = `${V2.icon(nextDark ? "sun" : "moon", 16)}<span>${nextDark ? "切浅色" : "切深色"}</span>`;
        };
        dr.querySelectorAll("[data-dr-acc]").forEach((b) => {
          b.onclick = () => {
            V2.applyTheme(V2.getThemePrefs().mode, b.dataset.drAcc);
            dr.querySelectorAll("[data-dr-acc]").forEach((x) => x.classList.toggle("active", x.dataset.drAcc === b.dataset.drAcc));
          };
        });
        dr.querySelector("#v2-dr-v1").onclick = () => V2.switchToClassicV1();
      }
    });
  }

  // ==================== 3. TOVI AI DRAWER (FIXED: HMAC Ticket + history + SSE Type Parsing + Markdown + Image Upload + Shared Thread Sync!) ====================
  function aiStoreKey() {
    return "tovi_ai_threads_v1_" + (V2.state.activeToken || "guest");
  }

  function loadAiThreads() {
    try {
      const threads = JSON.parse(localStorage.getItem(aiStoreKey()) || "[]");
      if (Array.isArray(threads)) {
        return threads.filter((t) => t && t.id).map((t) => ({
          id: String(t.id),
          title: String(t.title || "新对话"),
          updatedAt: Number(t.updatedAt || Date.now()),
          messages: Array.isArray(t.messages) ? t.messages.map((m) => ({
            role: m.role,
            text: m.content || m.text || "",
            reasoning: m.reasoning || "",
            sources: m.sources || [],
            images: m.images || []
          })) : []
        }));
      }
    } catch (_) {}
    return [];
  }

  function saveAiThreads(threads) {
    try {
      const out = (threads || []).slice(0, 40).map((t) => ({
        id: t.id,
        title: t.title || "新对话",
        updatedAt: t.updatedAt || Date.now(),
        messages: (t.messages || []).slice(-30).map((m) => ({
          role: m.role,
          content: m.text,
          reasoning: m.reasoning || "",
          sources: m.sources || [],
          images: m.images || []
        }))
      }));
      localStorage.setItem(aiStoreKey(), JSON.stringify(out));
    } catch (_) {}
  }

  function renderAiMarkdown(mdText) {
    if (window.ToviAiMarkdown && typeof window.ToviAiMarkdown.render === "function") {
      return window.ToviAiMarkdown.render(String(mdText || ""));
    }
    return V2.esc(mdText || "").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\n/g, "<br/>");
  }

  function openAiDrawer() {
    if (!V2.isAuthed()) {
      V2.toast("访客预览模式不可使用 Tovi AI，请先绑定手表登录");
      openLoginSheet();
      return;
    }
    let threads = loadAiThreads();
    if (!threads.length) threads.push({ id: "v2_" + Date.now(), title: "新对话", updatedAt: Date.now(), messages: [] });
    let activeThreadId = threads[0].id;
    const getCurThread = () => threads.find((t) => t.id === activeThreadId) || threads[0];
    let aiHistory = getCurThread().messages;
    let aiTicket = "";
    let aiAbort = null;
    let pendingImages = [];
    let webSearchMode = "auto";

    function persistCurrent() {
      const cur = getCurThread();
      if (!cur) return;
      cur.messages = aiHistory;
      cur.updatedAt = Date.now();
      const firstUser = aiHistory.find((m) => m.role === "user" && m.text);
      if (firstUser) cur.title = firstUser.text.slice(0, 16);
      saveAiThreads(threads);
    }

    V2.openDrawer({
      bottomMobile: true,
      bodyHtml: `
        <div style="padding:14px 16px;border-bottom:1px solid var(--divider);display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <span style="color:var(--accent-ink);">${V2.icon("sparkles", 20)}</span>
            <div>
              <b style="font-size:15.5px;">Tovi AI 智能助手</b>
              <div id="v2-ai-quota" style="font-size:11px;color:var(--ink-secondary);">连接安全通道中…</div>
            </div>
          </div>
          <div style="display:flex;gap:4px;align-items:center;">
            <button type="button" class="v2-chip" id="v2-ai-web" style="min-height:30px;font-size:11.5px;padding:0 10px;" title="联网检索模式">${V2.icon("globe", 13)}<span>联网:自动</span></button>
            <button type="button" class="v2-icon-btn" id="v2-ai-new" title="新建对话">${V2.icon("plus", 17)}</button>
            <button type="button" class="v2-icon-btn" id="v2-ai-x">${V2.icon("close")}</button>
          </div>
        </div>
        <div id="v2-ai-threads" class="v2-chip-row" style="padding:8px 14px;border-bottom:1px solid var(--divider);flex-shrink:0;"></div>
        <div class="v2-ai-msgs" id="v2-ai-msgs"></div>
        <div id="v2-ai-img-strip" style="display:flex;gap:6px;padding:0 14px 6px;flex-wrap:wrap;"></div>
        <div class="v2-ai-inputbar">
          <label class="v2-icon-btn" style="cursor:pointer;" title="上传图片">
            ${V2.icon("image", 18)}
            <input type="file" id="v2-ai-file" accept="image/*" multiple class="hidden" />
          </label>
          <input class="v2-input" id="v2-ai-inp" placeholder="问我手表安装、RPK 兼容、或应用推荐…" style="min-height:42px;" />
          <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-ai-send" style="min-height:42px;padding:0 15px;">${V2.icon("send", 16)}</button>
        </div>
      `,
      onMount: (dr) => {
        const box = dr.querySelector("#v2-ai-msgs");
        const inp = dr.querySelector("#v2-ai-inp");
        const btn = dr.querySelector("#v2-ai-send");
        const qEl = dr.querySelector("#v2-ai-quota");
        const fInp = dr.querySelector("#v2-ai-file");
        const imgStrip = dr.querySelector("#v2-ai-img-strip");
        const webBtn = dr.querySelector("#v2-ai-web");
        if (webBtn) {
          webBtn.onclick = () => {
            webSearchMode = webSearchMode === "on" ? "auto" : "on";
            webBtn.classList.toggle("active", webSearchMode === "on");
            webBtn.innerHTML = `${V2.icon("globe", 13)}<span>${webSearchMode === "on" ? "联网:强制" : "联网:自动"}</span>`;
          };
        }

        async function fetchAiStatus() {
          const r = await V2.api("/api/v1/ai/status");
          if (r.ok && r.data) {
            aiTicket = r.data.ticket || "";
            const q = r.data.quota || {};
            const rem = q.freeRemaining !== undefined ? q.freeRemaining : (r.data.remaining !== undefined ? r.data.remaining : q.remaining);
            const bal = r.data.creditBalance !== undefined ? r.data.creditBalance : V2.state.credits;
            if (qEl) qEl.textContent = rem !== undefined ? `今日免费剩余 ${rem} 次 · ${bal} Credit` : "安全通道已就绪";
          } else {
            if (qEl) qEl.textContent = (r.data && r.data.error) || "请先登录手表账号使用 AI";
          }
        }
        fetchAiStatus();

        const threadsBar = dr.querySelector("#v2-ai-threads");
        function drawThreadsBar() {
          if (!threadsBar) return;
          threadsBar.innerHTML = threads.slice(0, 12).map((t) => `
            <span class="v2-chip ${t.id === activeThreadId ? "active" : ""}" style="min-height:28px;font-size:12px;padding:0 8px 0 11px;gap:4px;cursor:pointer;" data-ait-pick="${V2.esc(t.id)}">
              <span>${V2.esc(t.title || "新对话")}</span>
              ${threads.length > 1 ? `<button type="button" data-ait-del="${V2.esc(t.id)}" aria-label="删除对话" style="font-size:13px;line-height:1;opacity:0.75;padding:0 2px;">×</button>` : ""}
            </span>
          `).join("");
          threadsBar.querySelectorAll("[data-ait-pick]").forEach((el) => {
            el.onclick = () => {
              if (aiAbort) { try { aiAbort.abort(); } catch (_) {} aiAbort = null; btn.innerHTML = V2.icon("send", 16); }
              activeThreadId = el.dataset.aitPick;
              aiHistory = getCurThread().messages;
              drawThreadsBar();
              drawMsgs();
            };
          });
          threadsBar.querySelectorAll("[data-ait-del]").forEach((b) => {
            b.onclick = (ev) => {
              ev.stopPropagation();
              const delId = b.dataset.aitDel;
              threads = threads.filter((t) => t.id !== delId);
              if (!threads.length) threads.push({ id: "v2_" + Date.now(), title: "新对话", updatedAt: Date.now(), messages: [] });
              if (activeThreadId === delId) activeThreadId = threads[0].id;
              aiHistory = getCurThread().messages;
              saveAiThreads(threads);
              drawThreadsBar();
              drawMsgs();
            };
          });
        }
        drawThreadsBar();

        dr.querySelector("#v2-ai-x").onclick = () => {
          if (aiAbort) { try { aiAbort.abort(); } catch (_) {} aiAbort = null; }
          V2.closeDrawer();
        };
        dr.querySelector("#v2-ai-new").onclick = () => {
          if (aiAbort) { try { aiAbort.abort(); } catch (_) {} aiAbort = null; btn.innerHTML = V2.icon("send", 16); }
          const nt = { id: "v2_" + Date.now(), title: "新对话", updatedAt: Date.now(), messages: [] };
          threads.unshift(nt);
          activeThreadId = nt.id;
          aiHistory = nt.messages;
          pendingImages = [];
          saveAiThreads(threads);
          syncImgStrip();
          drawThreadsBar();
          drawMsgs();
          V2.toast("已新建对话");
        };

        function syncImgStrip() {
          imgStrip.innerHTML = pendingImages.map((im, i) => `
            <div style="position:relative;">
              <img src="${V2.esc(im.url || im.previewUrl || "")}" style="width:44px;height:44px;border-radius:8px;object-fit:cover;" alt="" />
              <button type="button" data-ai-rm="${i}" style="position:absolute;top:-5px;right:-5px;width:18px;height:18px;border-radius:50%;background:var(--danger);color:#fff;font-size:11px;">×</button>
            </div>
          `).join("");
          imgStrip.querySelectorAll("[data-ai-rm]").forEach((b) => {
            b.onclick = () => { pendingImages.splice(Number(b.dataset.aiRm), 1); syncImgStrip(); };
          });
        }

        fInp.onchange = async () => {
          if (!aiTicket) await fetchAiStatus();
          for (const f of Array.from(fInp.files || []).slice(0, 3 - pendingImages.length)) {
            const fd = new FormData();
            fd.append("file", f);
            const r = await V2.api("/api/v1/ai/upload-image", {
              method: "POST",
              headers: aiTicket ? { "X-Tovi-AI-Ticket": aiTicket } : {},
              body: fd
            });
            if (r.ok && r.data && (r.data.imageId || r.data.url)) {
              pendingImages.push({ id: r.data.imageId || "", url: r.data.url || r.data.previewUrl || "" });
              syncImgStrip();
            } else {
              V2.toast((r.data && r.data.error) || "图片上传失败");
            }
          }
          fInp.value = "";
        };

        function drawMsgs() {
          if (!aiHistory.length) {
            box.innerHTML = `
              <div class="v2-ai-bubble bot">你好！我是 Tovi AI，支持多轮对话、思考链与图片识图，可帮你解答手表 RPK 安装方式、表盘字体制作或推荐高分应用。</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                ${["怎么把 RPK 装到手表上？", "推荐几款热门实用工具", "手表文件闪传怎么用？"].map((q) => `<button type="button" class="v2-chip" data-aiq="${V2.esc(q)}">${V2.esc(q)}</button>`).join("")}
              </div>
            `;
            box.querySelectorAll("[data-aiq]").forEach((b) => { b.onclick = () => sendPrompt(b.dataset.aiq); });
            return;
          }
          box.innerHTML = aiHistory.map((m, idx) => {
            if (m.role === "user") {
              const uImgs = Array.isArray(m.images) && m.images.length
                ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">${m.images.map((im) => `<img src="${V2.esc(im.url || im.previewUrl || im)}" style="width:68px;height:68px;border-radius:8px;object-fit:cover;" alt="" />`).join("")}</div>`
                : "";
              return `<div class="v2-ai-bubble user">${uImgs}<div>${V2.esc(m.text)}</div></div>`;
            }
            const thinkHtml = m.reasoning
              ? `<div class="v2-acc v2-ai-think"><button type="button" class="v2-acc-head" data-acc-toggle="1" aria-expanded="false"><span>深度思考过程</span><span class="v2-acc-chev">${V2.ICONS.chev_down}</span></button><div class="v2-acc-body"><div style="padding-top:6px;white-space:pre-wrap;">${V2.esc(m.reasoning)}</div></div></div>`
              : "";
            const srcHtml = Array.isArray(m.sources) && m.sources.length
              ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">${m.sources.slice(0, 5).map((s) => `<a href="${V2.esc(s.url || "#")}" target="_blank" rel="noopener" class="v2-chip" style="min-height:26px;font-size:11px;padding:0 9px;">${V2.esc(s.title || s.domain || "来源")}</a>`).join("")}</div>`
              : "";
            return `<div class="v2-ai-bubble bot">${thinkHtml}<div>${renderAiMarkdown(m.text || "思考中…")}</div>${srcHtml}${m.text ? `<div style="margin-top:6px;display:flex;justify-content:flex-end;"><button type="button" data-ai-copy="${idx}" style="font-size:11.5px;color:var(--ink-tertiary);display:inline-flex;align-items:center;gap:4px;">${V2.icon("copy", 12)}<span>复制</span></button></div>` : ""}</div>`;
          }).join("");
          box.querySelectorAll("[data-ai-copy]").forEach((b) => {
            b.onclick = () => {
              const m = aiHistory[Number(b.dataset.aiCopy)];
              if (m && m.text) V2.copyText(m.text, "已复制回答");
            };
          });
          V2.ui.mountAll(box);
          box.scrollTop = box.scrollHeight;
        }

        async function sendPrompt(txt, allowCreditOverage) {
          if (aiAbort) {
            aiAbort.abort();
            aiAbort = null;
            btn.innerHTML = V2.icon("send", 16);
            return;
          }
          const q = String(txt || "").trim();
          if (!q && !pendingImages.length) return;
          if (!aiTicket) await fetchAiStatus();
          if (!aiTicket) { V2.toast("请先绑定手表账号或刷新重试"); return; }

          if (!allowCreditOverage) {
            inp.value = "";
          }
          const sendImgs = allowCreditOverage ? [] : pendingImages.slice();
          if (!allowCreditOverage) {
            pendingImages = [];
            syncImgStrip();
          }

          const histPayload = aiHistory.slice(-10).map((x) => ({ role: x.role, content: x.text }));
          if (!allowCreditOverage) {
            aiHistory.push({ role: "user", text: q || "[发送图片]", images: sendImgs });
          }
          const botMsg = { role: "assistant", text: "", reasoning: "", sources: [] };
          aiHistory.push(botMsg);
          drawMsgs();

          aiAbort = new AbortController();
          btn.innerHTML = V2.icon("close", 16);

          try {
            const resp = await fetch("/api/v1/ai/chat/stream", {
              method: "POST",
              headers: V2.authHeaders({ "Content-Type": "application/json", "X-Tovi-AI-Ticket": aiTicket }),
              credentials: "same-origin",
              signal: aiAbort.signal,
              body: JSON.stringify({
                message: q,
                history: histPayload,
                webSearch: webSearchMode,
                allowCreditOverage: Boolean(allowCreditOverage),
                imageIds: sendImgs.map((x) => x.id).filter(Boolean)
              })
            });
            if (!resp.ok || !resp.body) {
              let ej = {};
              try { ej = await resp.json(); } catch (_) {}
              if (resp.status === 402 && ej.needCreditConfirm) {
                aiHistory.pop();
                aiAbort = null;
                btn.innerHTML = V2.icon("send", 16);
                drawMsgs();
                const cost = Number(ej.creditCost || 2);
                const yes = await V2.confirm("免费额度已用完", `今日免费 AI 对话额度已用尽，是否消耗 ${cost} Credit 继续本次对话？`, { okText: `消耗 ${cost} C 继续` });
                if (yes) sendPrompt(q, true);
                return;
              }
              botMsg.text = ej.error || "AI 服务暂时繁忙，请稍后再试。";
              drawMsgs();
              if (resp.status === 403) fetchAiStatus();
            } else {
              const reader = resp.body.getReader();
              const dec = new TextDecoder("utf-8");
              let buf = "";
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buf += dec.decode(value, { stream: true });
                const lines = buf.split("\n");
                buf = lines.pop() || "";
                for (const ln of lines) {
                  const s = ln.trim();
                  if (!s.startsWith("data:")) continue;
                  const payload = s.slice(5).trim();
                  if (!payload || payload === "[DONE]") continue;
                  try {
                    const obj = JSON.parse(payload);
                    const tp = obj.type || "";
                    if (tp === "reasoning_delta" && obj.text) {
                      botMsg.reasoning += obj.text;
                      drawMsgs();
                    } else if (tp === "delta" && (obj.text || obj.delta)) {
                      botMsg.text += (obj.text || obj.delta);
                      drawMsgs();
                    } else if (tp === "sources" && Array.isArray(obj.sources)) {
                      botMsg.sources = obj.sources;
                      drawMsgs();
                    } else if (tp === "error" || obj.error) {
                      botMsg.text = obj.error || "生成中断";
                      drawMsgs();
                    } else if (!tp && (obj.delta || obj.content)) {
                      botMsg.text += (obj.delta || obj.content);
                      drawMsgs();
                    }
                  } catch (_) {}
                }
              }
              if (!botMsg.text) { botMsg.text = "未收到有效回复，请重试。"; drawMsgs(); }
            }
          } catch (err) {
            if (err && err.name === "AbortError") {
              botMsg.text = botMsg.text || "已停止生成。";
            } else {
              botMsg.text = "网络中断，请稍后重试。";
            }
            drawMsgs();
          }
          aiAbort = null;
          btn.innerHTML = V2.icon("send", 16);
          persistCurrent();
          drawThreadsBar();
          fetchAiStatus();
        }

        btn.onclick = () => sendPrompt(inp.value);
        inp.onkeydown = (e) => { if (e.key === "Enter") sendPrompt(inp.value); };
        drawMsgs();
      }
    });
  }

  // ==================== 4. PROFILE & AUTHOR PAGE (FIXED: isSelf, accountSuspended, followersCount, RPK+Theme+Favs+Inbox!) ====================
  async function renderAuthorOrProfile(stage, targetToken, seq) {
    V2.hideStickyBar();
    if (!targetToken && !V2.isAuthed()) {
      stage.innerHTML = `<div class="v2-card v2-empty"><div class="v2-empty-title">请先绑定手表账号</div><button type="button" class="v2-btn v2-btn-primary" id="v2-pr-login">绑定 / 登录手表</button></div>`;
      stage.querySelector("#v2-pr-login").onclick = openLoginSheet;
      return;
    }

    const tok = targetToken || V2.state.activeToken;
    stage.innerHTML = `<div class="v2-skel" style="height:220px;border-radius:var(--r-xl);margin-bottom:20px;"></div>` + V2.skelGrid(6);

    const { ok, data } = await V2.api(`/api/v1/authors/${encodeURIComponent(tok)}`);
    if (seq && !V2.isRouteActive(seq)) return;

    if (!ok || !data || !data.author) {
      stage.innerHTML = `<div class="v2-empty"><div class="v2-empty-title">未找到该用户主页</div><div>${V2.esc((data && data.error) || "")}</div></div>`;
      return;
    }
    const a = data.author;
    const isMe = Boolean(a.isSelf || !targetToken || V2.normalizeTok(targetToken) === V2.state.activeToken);

    // FIXED: backend returns a.accountSuspended: true!
    if (a.accountSuspended || a.suspended || a.isSuspended) {
      stage.innerHTML = `
        <div class="v2-prof-banner" style="padding:36px 24px;text-align:center;">
          <div style="width:84px;height:84px;border-radius:50%;margin:0 auto 14px;background:var(--bg-surface-2);display:flex;align-items:center;justify-content:center;color:var(--ink-tertiary);">${V2.icon("user", 36)}</div>
          <h1 style="font-size:20px;font-weight:700;margin:0 0 6px;">${V2.esc(a.nickname || "账号已封禁")}</h1>
          ${a.bio ? `<p style="font-size:13.5px;color:var(--ink-secondary);max-width:420px;margin:0 auto 14px;">${V2.esc(a.bio)}</p>` : ""}
          <div style="display:inline-flex;align-items:center;gap:6px;padding:8px 16px;border-radius:var(--r-pill);background:var(--bg-subtle);color:var(--ink-secondary);font-size:13px;font-weight:600;">
            ${V2.icon("shield", 16)}<span>该账号已被暂停使用，作品与动态已隐藏</span>
          </div>
        </div>
      `;
      return;
    }

    const rpkWorks = Array.isArray(data.rpkWorks) ? data.rpkWorks : (Array.isArray(data.works) ? data.works.filter((x) => x.store === "rpk" || String(x.id || "").startsWith("rpk_")) : []);
    const themeWorks = Array.isArray(data.themeWorks) ? data.themeWorks : (Array.isArray(data.works) ? data.works.filter((x) => !(x.store === "rpk" || String(x.id || "").startsWith("rpk_"))) : []);
    let followersCount = Number(a.followersCount !== undefined ? a.followersCount : (a.followerCount || 0));
    const followingCount = Number(a.followingCount || 0);
    let following = Boolean(a.isFollowing || data.isFollowing);
    let isMutual = Boolean(a.isMutual);
    let isBlockedByMe = Boolean(a.isBlockedByMe);
    let hasBlockedMe = Boolean(a.hasBlockedMe);
    const followLabel = () => (isMutual ? "互相关注" : (following ? "已关注" : (isBlockedByMe ? "已拉黑" : "关注作者")));
    let activeTab = rpkWorks.length ? "rpk" : "theme";

    const COVER_PRESETS = {
      sunset: "linear-gradient(135deg,#2C1B18,#6B3529,#B05B3B)",
      aurora: "linear-gradient(135deg,#0D2426,#134E4A,#1D6B63)",
      midnight: "linear-gradient(135deg,#11141E,#1E2538,#2D3748)",
      sakura: "linear-gradient(135deg,#3A1F2B,#70384C,#A85A72)",
      forest: "linear-gradient(135deg,#132219,#1F3D2B,#2F5B40)"
    };
    const coverBg = !a.coverUrl && a.coverPreset && COVER_PRESETS[a.coverPreset] ? ` style="background:${COVER_PRESETS[a.coverPreset]}"` : "";

    stage.innerHTML = `
      <div class="v2-prof-banner">
        <div class="v2-prof-cover"${coverBg}>
          ${a.coverUrl ? `<img src="${V2.esc(a.coverUrl)}" alt="背景封面" />` : ""}
        </div>
        <div class="v2-prof-body">
          <div class="v2-prof-head">
            ${V2.renderAvatar({ url: a.avatarUrl, fallback: a.avatarUrlFallback, headframeUrl: a.headframeUrl, size: 80, cls: "is-prof" })}
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${isMe ? `
                <label class="v2-btn v2-btn-subtle v2-btn-sm" style="cursor:pointer;">换头像<input type="file" id="v2-up-av" accept="image/*" class="hidden" /></label>
                <label class="v2-btn v2-btn-subtle v2-btn-sm" style="cursor:pointer;">换封面<input type="file" id="v2-up-cov" accept="image/*" class="hidden" /></label>
                <a href="#/settings" class="v2-btn v2-btn-subtle v2-btn-sm">设置</a>
                <a href="#/console" class="v2-btn v2-btn-primary v2-btn-sm">创作中心</a>
              ` : `
                <button type="button" class="v2-btn ${following ? "v2-btn-subtle" : "v2-btn-primary"} v2-btn-sm" id="v2-follow-btn">${followLabel()}</button>
                ${(!isBlockedByMe && !hasBlockedMe && a.token !== "OFFICIAL" && a.token !== "SAFETY_BOT") ? `<button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-dm-btn">发私信</button>` : ""}
              `}
            </div>
          </div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h1 style="font-size:22px;font-weight:800;margin:0;letter-spacing:-0.02em;">${V2.esc(a.nickname || "Tovi 创作者")}</h1>
              ${V2.renderVBadge(a.badge)}
              ${a.level && a.level.label ? `<span class="v2-chip" style="min-height:24px;font-size:11px;padding:0 8px;">${V2.esc(a.level.label)}</span>` : ""}
            </div>
            <p style="font-size:14px;color:var(--ink-secondary);margin:6px 0 10px;">${V2.renderTextWithEmoji(a.bio || "这位创作者很神秘，还没有写下简介。")}</p>
            <div class="tabular" style="display:flex;gap:18px;font-size:13.5px;color:var(--ink-secondary);flex-wrap:wrap;">
              <span><b style="color:var(--ink-primary);">${rpkWorks.length + themeWorks.length}</b> 作品</span>
              <button type="button" id="v2-open-followers" style="color:inherit;"><b id="v2-fwer-cnt" style="color:var(--ink-primary);">${followersCount}</b> 粉丝</button>
              <button type="button" id="v2-open-following" style="color:inherit;"><b style="color:var(--ink-primary);">${followingCount}</b> 关注</button>
            </div>
          </div>
        </div>
      </div>

      <div class="v2-chip-row" style="margin-bottom:16px;" id="v2-prof-tabs">
        <button type="button" class="v2-chip ${activeTab === "rpk" ? "active" : ""}" data-ptab="rpk">RPK 应用 (${rpkWorks.length})</button>
        <button type="button" class="v2-chip ${activeTab === "theme" ? "active" : ""}" data-ptab="theme">主题作品 (${themeWorks.length})</button>
        ${isMe ? `<button type="button" class="v2-chip" data-ptab="favs">我的收藏 (${V2.state.favorites.length})</button>` : ""}
        ${isMe ? `<button type="button" class="v2-chip" data-ptab="inbox">手表推送箱与历史</button>` : ""}
      </div>
      <div id="v2-prof-pane"></div>
    `;

    const pane = stage.querySelector("#v2-prof-pane");

    async function drawProfTab() {
      stage.querySelectorAll("[data-ptab]").forEach((b) => b.classList.toggle("active", b.dataset.ptab === activeTab));
      if (activeTab === "rpk") {
        pane.innerHTML = rpkWorks.length ? `<div class="v2-grid">${rpkWorks.map((it, i) => V2.renderAppCard(it, i)).join("")}</div>` : `<div class="v2-card v2-empty"><div class="v2-empty-title">暂无公开 RPK 应用</div></div>`;
      } else if (activeTab === "theme") {
        pane.innerHTML = themeWorks.length ? `<div class="v2-grid">${themeWorks.map((it, i) => V2.renderAppCard(it, i)).join("")}</div>` : `<div class="v2-card v2-empty"><div class="v2-empty-title">暂无公开主题作品</div></div>`;
      } else if (activeTab === "favs") {
        pane.innerHTML = V2.skelGrid(6);
        const r = await V2.api(`/api/v1/watch/${encodeURIComponent(V2.state.activeToken)}/favorites`);
        const favItems = (r.data && (r.data.items || r.data.favorites)) || [];
        const rich = favItems.filter((x) => typeof x === "object" && x.id);
        pane.innerHTML = rich.length
          ? `
            <div style="display:flex;justify-content:flex-end;margin-bottom:12px;">
              <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-fav-repush">${V2.icon("watch", 16)}<span>一键推送全部收藏至手表 (${rich.length})</span></button>
            </div>
            <div class="v2-grid">${rich.map((it, i) => V2.renderAppCard(it, i)).join("")}</div>
          `
          : `<div class="v2-card v2-empty"><div class="v2-empty-title">还没有收藏作品</div><div>在任意作品详情页点「收藏」即可收录于此</div></div>`;
        const rep = pane.querySelector("#v2-fav-repush");
        if (rep) {
          rep.onclick = async () => {
            const ids = rich.map((x) => x.id);
            const pr = await V2.api("/api/v1/push/batch", { method: "POST", body: JSON.stringify({ itemIds: ids, tokens: [V2.state.activeToken] }) });
            V2.toast(pr.ok ? `已批量推送 ${ids.length} 件收藏作品至手表！` : ((pr.data && pr.data.error) || "推送失败"));
          };
        }
      } else if (activeTab === "inbox") {
        pane.innerHTML = `<div class="v2-skel" style="height:140px;"></div>`;
        const [inbRes, hisRes] = await Promise.all([
          V2.api(`/api/v1/watch/${encodeURIComponent(V2.state.activeToken)}/inbox?page=1&pageSize=30`),
          V2.api(`/api/v1/watch/${encodeURIComponent(V2.state.activeToken)}/history?limit=30`)
        ]);
        const inb = (inbRes.data && (inbRes.data.items || inbRes.data.inbox)) || [];
        const hist = (hisRes.data && (hisRes.data.history || hisRes.data.items)) || [];
        pane.innerHTML = `
          <div class="v2-card">
            <div class="v2-card-h"><span>待手表拉取推送箱 (${inb.length})</span></div>
            ${inb.length ? inb.map((it) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid var(--divider);gap:10px;">
                <a href="#/item/${String(it.id || "").startsWith("rpk_") ? "rpk" : "theme"}/${encodeURIComponent(it.id)}" style="font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(it.name || it.id)}</a>
                <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" data-rm-inb="${V2.esc(it.id)}">移出</button>
              </div>
            `).join("") : `<div style="font-size:13.5px;color:var(--ink-secondary);">推送箱为空</div>`}
          </div>
          <div class="v2-card">
            <div class="v2-card-h"><span>近期推送历史 (${hist.length})</span></div>
            ${hist.length ? hist.slice(0, 30).map((h) => {
              const hid = h.itemId || h.id || "";
              const hHref = hid ? `#/item/${String(hid).startsWith("rpk_") ? "rpk" : "theme"}/${encodeURIComponent(hid)}` : "";
              const tgs = Array.isArray(h.targetTokens) && h.targetTokens.length ? ` · ${h.targetTokens.length} 台设备` : "";
              return `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-top:1px solid var(--divider);font-size:13px;gap:10px;">
                ${hHref ? `<a href="${hHref}" style="font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(h.itemName || h.name || hid)}</a>` : `<b>${V2.esc(h.itemName || h.name || "")}</b>`}
                <span style="color:var(--ink-tertiary);flex-shrink:0;">${V2.esc((h.createdAtText || V2.fmtTs(h.ts)) + tgs)}</span>
              </div>
            `;
            }).join("") : `<div style="font-size:13.5px;color:var(--ink-secondary);">暂无推送历史</div>`}
          </div>
        `;
        pane.querySelectorAll("[data-rm-inb]").forEach((b) => {
          b.onclick = async () => {
            const r = await V2.api(`/api/v1/watch/${encodeURIComponent(V2.state.activeToken)}/inbox/${encodeURIComponent(b.dataset.rmInb)}`, { method: "DELETE" });
            V2.toast(r.ok ? "已移出推送箱" : "操作失败");
            if (r.ok) drawProfTab();
          };
        });
      }
    }

    stage.querySelectorAll("[data-ptab]").forEach((b) => { b.onclick = () => { activeTab = b.dataset.ptab; drawProfTab(); }; });
    drawProfTab();

    // Avatar & Cover Upload on Own Profile
    const upAv = stage.querySelector("#v2-up-av");
    if (upAv) {
      upAv.onchange = async () => {
        const f = upAv.files && upAv.files[0];
        if (!f) return;
        const fd = new FormData();
        fd.append("file", f);
        const r = await V2.api("/api/v1/profile/avatar", { method: "POST", body: fd });
        V2.toast(r.ok ? "头像已更新！" : ((r.data && r.data.error) || "头像上传失败"));
        if (r.ok) { await V2.refreshSession(); renderAuthorOrProfile(stage, targetToken, seq); }
      };
    }
    const upCov = stage.querySelector("#v2-up-cov");
    if (upCov) {
      upCov.onchange = async () => {
        const f = upCov.files && upCov.files[0];
        if (!f) return;
        const fd = new FormData();
        fd.append("file", f);
        const r = await V2.api("/api/v1/profile/cover", { method: "POST", body: fd });
        V2.toast(r.ok ? "主页封面已更新！" : ((r.data && r.data.error) || "封面上传失败"));
        if (r.ok) renderAuthorOrProfile(stage, targetToken, seq);
      };
    }

    // Followers & Following Sheets
    async function openRelSheet(kind, title) {
      const r = await V2.api(`/api/v1/authors/${encodeURIComponent(a.publicId || a.token || tok)}/${kind}`);
      const list = (r.data && (r.data.users || r.data.list || r.data[kind])) || [];
      V2.openSheet({
        title: `${title} (${list.length})`,
        bodyHtml: list.length ? `<div style="display:flex;flex-direction:column;gap:8px;">${list.map((u) => `
          <a href="#/author/${encodeURIComponent(u.publicId || u.token)}" class="v2-row-btn" data-rel-link="1" style="border:1px solid var(--border-hairline);border-radius:var(--r-sm);overflow:visible;">
            <div style="display:flex;align-items:center;gap:12px;">
              ${V2.renderAvatar({ url: u.avatarUrl, fallback: u.avatarUrlFallback, headframeUrl: u.headframeUrl, size: 38 })}
              <b>${V2.esc(u.nickname || "创作者")} ${V2.renderVBadge(u.badge)}</b>
            </div>
            ${V2.icon("chev_right", 16)}
          </a>
        `).join("")}</div>` : `<div class="v2-empty">${V2.esc((r.data && r.data.error) || "暂无公开列表")}</div>`,
        onMount: (sh) => { sh.querySelectorAll("[data-rel-link]").forEach((el) => { el.onclick = V2.closeSheet; }); }
      });
    }
    stage.querySelector("#v2-open-followers").onclick = () => openRelSheet("followers", "粉丝列表");
    stage.querySelector("#v2-open-following").onclick = () => openRelSheet("following", "关注列表");

    // Follow button: when already following/mutual, open Dual-SVG modal (取消关注 / 拉入黑名单并取消关注)
    const fBtn = stage.querySelector("#v2-follow-btn");
    const dmBtn = stage.querySelector("#v2-dm-btn");
    if (dmBtn) {
      dmBtn.onclick = () => {
        if (!V2.isAuthed()) { openLoginSheet(); return; }
        if (window.ToviPM) window.ToviPM.openDmWithUser(a.token || tok);
      };
    }
    if (fBtn) {
      const syncF = () => {
        fBtn.textContent = followLabel();
        fBtn.className = `v2-btn ${following ? "v2-btn-subtle" : "v2-btn-primary"} v2-btn-sm`;
        const fc = stage.querySelector("#v2-fwer-cnt");
        if (fc) fc.textContent = String(followersCount);
        if (dmBtn) dmBtn.style.display = (isBlockedByMe || hasBlockedMe) ? "none" : "";
      };
      fBtn.onclick = async () => {
        if (!V2.isAuthed()) { openLoginSheet(); return; }
        if (isBlockedByMe) {
          V2.toast("您已将对方拉入黑名单，请前往「设置 → 私信与隐私」移出黑名单");
          return;
        }
        if (following && window.ToviPM) {
          window.ToviPM.openFollowActionModal({
            targetToken: a.token || tok,
            nickname: a.nickname || tok,
            isMutual,
            onChanged: (st) => {
              following = Boolean(st.isFollowing);
              isMutual = Boolean(st.isMutual);
              isBlockedByMe = Boolean(st.isBlockedByMe);
              if (st.followersCount !== undefined) followersCount = Number(st.followersCount || 0);
              syncF();
            },
          });
          return;
        }
        const r = await V2.api(`/api/v1/authors/${encodeURIComponent(a.token || tok)}/follow`, { method: "POST" });
        if (r.ok) {
          following = Boolean(r.data && r.data.following);
          isMutual = Boolean(r.data && r.data.isMutual);
          if (r.data && r.data.followersCount !== undefined) followersCount = Number(r.data.followersCount || 0);
          syncF();
          V2.toast(isMutual ? "已互相关注，现可自由私信（30条/分钟）" : (following ? "已关注作者" : "已取消关注"));
        } else {
          V2.toast((r.data && r.data.error) || "操作失败");
        }
      };
    }
  }

  // ==================== 5. CLAUDE-STYLE SELF SUSPENSION (FIXED: >=12 chars + policyLabel + appealSubmitted!) ====================
  function renderSuspendedView(info) {
    const stage = document.getElementById("v2-stage");
    if (!stage) return;
    V2.hideStickyBar();
    const reason = (info && (info.reason || info.detail)) || "经安全与合规系统核查，您的账号违反了 Tovi Play 社区准则。";
    const sanctionId = (info && (info.sanctionId || info.caseId || info.id)) || "";
    const policyLabel = (info && info.policyLabel) || "";
    const createdAt = (info && info.createdAtText) || "";
    const expiresAt = (info && info.expiresAtText) || "";
    const appealed = Boolean(info && info.appealSubmitted);
    const appealStatus = (info && info.appealStatus) || "";
    const appealNote = (info && info.appealReviewNote) || "";
    stage.innerHTML = `
      <div class="v2-suspend-wrap">
        <div style="width:48px;height:48px;border-radius:14px;background:var(--danger-soft);color:var(--danger);display:flex;align-items:center;justify-content:center;margin-bottom:18px;">${V2.icon("shield", 24)}</div>
        <h1 style="font-size:24px;font-weight:800;letter-spacing:-0.025em;margin:0 0 10px;">您的 Tovi Play 账号已被暂停</h1>
        <p style="font-size:14.5px;color:var(--ink-secondary);line-height:1.68;margin:0 0 18px;">为维护智能手表社区的安全与合规生态，此账号及关联设备已暂停访问核心服务。如您认为存在误判，可在下方提交人工复核申诉。</p>
        <div style="padding:16px;border-radius:var(--r-md);background:var(--bg-subtle);margin-bottom:20px;font-size:13.5px;display:flex;flex-direction:column;gap:6px;">
          ${policyLabel ? `<div><span style="color:var(--ink-secondary);">涉及规则：</span><b>${V2.esc(policyLabel)}</b></div>` : ""}
          <div><span style="color:var(--ink-secondary);">处理原因：</span><b>${V2.esc(reason)}</b></div>
          ${sanctionId ? `<div><span style="color:var(--ink-secondary);">案件编号：</span><code style="font-family:var(--font-mono);">${V2.esc(sanctionId)}</code></div>` : ""}
          ${createdAt ? `<div><span style="color:var(--ink-secondary);">生效时间：</span><span>${V2.esc(createdAt)}</span></div>` : ""}
          ${expiresAt ? `<div><span style="color:var(--ink-secondary);">预计解封：</span><span>${V2.esc(expiresAt)}</span></div>` : ""}
        </div>
        ${appealed ? `
          <div style="padding:14px 16px;border-radius:var(--r-md);background:var(--accent-soft);color:var(--accent-ink);font-size:13.5px;margin-bottom:18px;">
            <b>您已提交复核申诉</b> · 当前状态：${V2.esc(appealStatus || "待人工复核")}
            ${appealNote ? `<div style="margin-top:6px;color:var(--ink-primary);">审核意见：${V2.esc(appealNote)}</div>` : ""}
          </div>
        ` : `
          <div class="v2-field" style="margin-bottom:12px;">
            <label class="v2-label">正式复核申诉说明（至少 12 字）</label>
            <textarea class="v2-textarea" id="v2-sus-reason" placeholder="请详细说明情况，安全团队将在工作日人工复核…"></textarea>
          </div>
          <div class="v2-field" style="margin-bottom:16px;">
            <label class="v2-label">联系 QQ / 邮箱（选填）</label>
            <input class="v2-input" id="v2-sus-contact" maxlength="64" />
          </div>
        `}
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          ${!appealed ? `<button type="button" class="v2-btn v2-btn-primary" id="v2-sus-send">提交正式申诉</button>` : ""}
          <button type="button" class="v2-btn v2-btn-tonal" id="v2-sus-safety">${V2.icon("shield", 16)}<span>阅读《社区安全与违规处罚申诉规范》全文</span></button>
          <a href="/api/v1/account/suspension-export?token=${encodeURIComponent(V2.state.activeToken)}" target="_blank" class="v2-btn v2-btn-outline">导出个人数据档案</a>
          <button type="button" class="v2-btn v2-btn-subtle" id="v2-sus-out">退出此账号</button>
        </div>
      </div>
    `;
    const sendBtn = stage.querySelector("#v2-sus-send");
    if (sendBtn) {
      sendBtn.onclick = async () => {
        const explanation = stage.querySelector("#v2-sus-reason").value.trim();
        const contact = stage.querySelector("#v2-sus-contact").value.trim();
        if (explanation.length < 12) { V2.toast("请填写至少 12 字的正式申诉理由"); return; }
        const r = await V2.api("/api/v1/account/suspension-appeal", {
          method: "POST",
          body: JSON.stringify({ sanctionId, explanation, contact, token: V2.state.activeToken })
        });
        V2.toast(r.ok ? "正式申诉已提交，请留意审核结果" : ((r.data && r.data.error) || "提交失败"));
        if (r.ok) {
          info.appealSubmitted = true;
          info.appealStatus = "待人工复核";
          renderSuspendedView(info);
        }
      };
    }
    const safBtn = stage.querySelector("#v2-sus-safety");
    if (safBtn) safBtn.onclick = () => V2.openLegal("safety");
    stage.querySelector("#v2-sus-out").onclick = async () => {
      await V2.logoutWatch(V2.state.activeToken);
      V2.navigate("#/discover");
    };
  }

  // ==================== 5.9 STANDALONE FULLSCREEN PRIVATE MESSAGES & COLLABORATION GROUPS (#/pm) ====================
  async function renderPmPage(stage, qs, seq) {
    V2.hideStickyBar();
    const reqTid = (qs && qs.get("tid")) || "";
    if (!V2.isAuthed()) {
      stage.innerHTML = `
        <div class="v2-card v2-empty" style="max-width:520px;margin:48px auto;padding:42px 24px;">
          <div class="v2-empty-title">登录并绑定手表后使用私信与协作组</div>
          <div style="font-size:13px;color:var(--ink-secondary);margin:6px 0 16px;">全量 AES-256-GCM 密文落盘 · 与手表端私信实时同步</div>
          <button type="button" class="v2-btn v2-btn-primary" id="v2-pm-standalone-login">立即登录</button>
        </div>
      `;
      const lb = stage.querySelector("#v2-pm-standalone-login");
      if (lb) lb.onclick = openLoginSheet;
      return;
    }
    stage.innerHTML = `<div id="v2-pm-standalone-root"></div>`;
    const host = stage.querySelector("#v2-pm-standalone-root");
    if (window.ToviPM && host) {
      window.ToviPM.mountWorkspace(host, {
        initialTid: reqTid,
        onExit: () => V2.goBack("#/discover"),
      });
    }
  }

  // ==================== 6. MESSAGES, URGE & ANNOUNCEMENTS (Full One-Click Mark-All-Read + Per-Tab Sync!) ====================
  async function renderMessages(stage, seq) {
    V2.hideStickyBar();
    const hq = new URLSearchParams((window.location.hash.split("?")[1] || ""));
    const reqTab = hq.get("tab") || "";
    const reqTid = hq.get("tid") || "";
    if (reqTab === "pm") {
      V2.navigate(reqTid ? `#/pm?tid=${encodeURIComponent(reqTid)}` : "#/pm");
      return;
    }
    let tab = ["noti", "ann", "urge"].includes(reqTab) ? reqTab : (V2.isAuthed() ? "noti" : "ann");
    let notiCat = "all";

    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <h1 class="v2-sec-title" style="font-size:24px;">消息通知中心</h1>
          ${V2.isAuthed() ? `<button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-msg-readall-global">${V2.icon("check", 15)}<span>一键全部已读</span></button>` : ""}
          <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-msg-go-pm">进入独立私信与协作组 →</button>
        </div>
        <div class="v2-seg">
          <button type="button" class="v2-seg-btn ${tab === "noti" ? "active" : ""}" data-mtab="noti">个人消息</button>
          <button type="button" class="v2-seg-btn ${tab === "ann" ? "active" : ""}" data-mtab="ann">官方公告</button>
          <button type="button" class="v2-seg-btn ${tab === "urge" ? "active" : ""}" data-mtab="urge">催更提醒</button>
        </div>
      </div>
      <div id="v2-msg-body"><div class="v2-skel" style="height:180px;"></div></div>
    `;
    const goPmBtn = stage.querySelector("#v2-msg-go-pm");
    if (goPmBtn) goPmBtn.onclick = () => V2.navigate("#/pm");

    const globalReadBtn = stage.querySelector("#v2-msg-readall-global");
    if (globalReadBtn) {
      globalReadBtn.onclick = async () => {
        globalReadBtn.disabled = true;
        try {
          // Omitting `ids` marks ALL notifications + ALL announcements read server-side, plus urges!
          const [r1] = await Promise.all([
            V2.api("/api/v1/notifications/read", { method: "POST", body: JSON.stringify({}) }),
            V2.api("/api/v1/announcements/read", { method: "POST", body: JSON.stringify({}) }),
            V2.api("/api/v1/notifications/urge/read", { method: "POST" })
          ]);
          V2.state.unreadCount = Number((r1 && r1.data && r1.data.unreadCount) || 0);
          V2.syncTopAvatar();
          V2.toast("已一键将全部个人消息、官方公告与催更标为已读");
          draw();
        } finally {
          globalReadBtn.disabled = false;
        }
      };
    }

    function matchNotiCat(n, cat) {
      if (cat === "all") return true;
      const tp = String(n.type || "");
      if (cat === "safety") return tp.includes("safety") || tp.includes("takedown") || tp.includes("quarantine") || tp.includes("reject") || tp === "risk_alert";
      if (cat === "new_work") return tp === "new_work" || tp === "rpk_update_live" || tp === "theme_update_live" || tp === "rpk_approved";
      if (cat === "interact") return ["comment", "reply", "like", "rate", "creator_feedback", "creator_feedback_reply"].includes(tp);
      if (cat === "follow") return tp === "follow";
      return true;
    }

    async function draw() {
      stage.querySelectorAll("[data-mtab]").forEach((b) => b.classList.toggle("active", b.dataset.mtab === tab));
      const box = stage.querySelector("#v2-msg-body");
      if (tab === "pm") {
        if (!V2.isAuthed()) {
          box.innerHTML = `<div class="v2-card v2-empty"><div class="v2-empty-title">登录并绑定手表后使用私信与协作组</div><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-pm-login">立即登录</button></div>`;
          box.querySelector("#v2-pm-login").onclick = openLoginSheet;
          return;
        }
        if (window.ToviPM) window.ToviPM.mountWorkspace(box, { initialTid: reqTid });
        return;
      }
      if (tab === "ann") {
        const { data } = await V2.api("/api/v1/announcements?limit=30");
        if (seq && !V2.isRouteActive(seq)) return;
        const list = (data && data.announcements) || [];
        const unreadAnnCount = list.filter((a) => !a.read).length;
        if (!list.length) { box.innerHTML = `<div class="v2-card v2-empty"><div class="v2-empty-title">暂无公告</div></div>`; return; }
        box.innerHTML = `
          ${(V2.isAuthed() && unreadAnnCount > 0) ? `<div style="display:flex;justify-content:flex-end;margin-bottom:10px;"><button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-ann-readall">${V2.icon("check", 14)}<span>全部公告标为已读 (${unreadAnnCount})</span></button></div>` : ""}
          <div class="v2-list-card">${list.map((a) => `
          <button type="button" class="v2-row-btn" data-ann-id="${V2.esc(a.id)}">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                ${!a.read ? `<span class="v2-ann-udot" style="width:7px;height:7px;border-radius:50%;background:var(--accent);flex-shrink:0;"></span>` : ""}
                <span style="font-weight:700;font-size:14.5px;">${V2.esc(a.title)}</span>
                ${V2.renderVBadge(a.actorBadge || { tier: 1, label: "官方公告", icon: "badge_official" }, true)}
              </div>
              <div style="font-size:13px;color:var(--ink-secondary);margin-top:3px;">${V2.renderTextWithEmoji(a.snippet || a.summary || "")}</div>
              <div style="font-size:11.5px;color:var(--ink-tertiary);margin-top:4px;">${V2.esc(a.createdAtText || "")}</div>
            </div>
            ${V2.icon("chev_right", 18)}
          </button>
        `).join("")}</div>`;
        const annRa = box.querySelector("#v2-ann-readall");
        if (annRa) {
          annRa.onclick = async () => {
            const rr = await V2.api("/api/v1/announcements/read", { method: "POST", body: JSON.stringify({}) });
            if (rr.data && rr.data.unreadCount !== undefined) V2.state.unreadCount = Number(rr.data.unreadCount || 0);
            V2.syncTopAvatar();
            V2.toast("官方公告已全部标为已读");
            draw();
          };
        }
        box.querySelectorAll("[data-ann-id]").forEach((b) => {
          b.onclick = async () => {
            const aid = b.dataset.annId;
            const r = await V2.api(`/api/v1/announcements/${encodeURIComponent(aid)}`);
            if (V2.isAuthed()) {
              const dot = b.querySelector(".v2-ann-udot");
              if (dot) dot.remove();
              const rr = await V2.api("/api/v1/announcements/read", { method: "POST", body: JSON.stringify({ ids: [aid] }) });
              if (rr.data && rr.data.unreadCount !== undefined) {
                V2.state.unreadCount = Number(rr.data.unreadCount || 0);
                V2.syncTopAvatar();
              }
            }
            const item = (r.data && (r.data.announcement || r.data)) || {};
            V2.openSheet({
              title: item.title || "官方公告",
              wide: true,
              bodyHtml: `<div style="font-size:12.5px;color:var(--ink-tertiary);margin-bottom:12px;">${V2.esc(item.createdAtText || "")}</div><div style="font-size:14.5px;line-height:1.72;white-space:pre-wrap;">${V2.renderTextWithEmoji(item.body || item.content || item.snippet || "")}</div>`
            });
          };
        });
      } else if (tab === "noti") {
        if (!V2.isAuthed()) {
          box.innerHTML = `<div class="v2-card v2-empty"><div class="v2-empty-title">登录后查看个人消息</div><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-m-login">绑定手表</button></div>`;
          box.querySelector("#v2-m-login").onclick = openLoginSheet;
          return;
        }
        const { data } = await V2.api("/api/v1/notifications?limit=60");
        if (seq && !V2.isRouteActive(seq)) return;
        const allList = (data && data.notifications) || [];
        const list = allList.filter((n) => matchNotiCat(n, notiCat));
        const unreadIds = allList.filter((n) => !n.read && n.id).map((n) => n.id);
        box.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <div class="v2-chip-row" style="padding:0;margin:0;">
              ${[["all", "全部"], ["interact", "评论与互动"], ["new_work", "关注新作"], ["follow", "新增粉丝"], ["safety", "安全与审核"]].map(([k, l]) => `<button type="button" class="v2-chip ${notiCat === k ? "active" : ""}" data-ncat="${k}">${l}</button>`).join("")}
            </div>
            <div style="display:flex;gap:8px;">
              <a href="#/console/feedback" class="v2-btn v2-btn-subtle v2-btn-sm">用户反馈箱</a>
              ${unreadIds.length ? `<button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-noti-readall">全部标为已读 (${unreadIds.length})</button>` : ""}
            </div>
          </div>
          ${!list.length ? `<div class="v2-card v2-empty"><div class="v2-empty-title">当前分类暂无通知</div></div>` : `
            <div class="v2-list-card">${list.map((n, i) => {
              const headline = n.title || [n.actorName, n.itemName ? `· ${n.itemName}` : ""].filter(Boolean).join(" ") || "系统通知";
              const content = n.snippet || n.body || n.summary || "";
              return `
                <button type="button" class="v2-row-btn" data-nidx="${i}" style="overflow:visible;">
                  <div style="display:flex;align-items:flex-start;gap:12px;min-width:0;flex:1;">
                    ${V2.renderAvatar({ url: n.actorAvatar, headframeUrl: n.actorHeadframe, size: 38 })}
                    <div style="min-width:0;flex:1;">
                      <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                        ${!n.read ? `<span style="width:7px;height:7px;border-radius:50%;background:var(--accent);flex-shrink:0;"></span>` : ""}
                        <span style="font-weight:700;font-size:14px;">${V2.renderTextWithEmoji(headline)}</span>
                        ${V2.renderVBadge(n.actorBadge, true)}
                      </div>
                      <div style="font-size:13px;color:var(--ink-secondary);margin-top:3px;white-space:pre-wrap;">${V2.renderTextWithEmoji(content)}</div>
                      <div style="font-size:11.5px;color:var(--ink-tertiary);margin-top:4px;">${V2.esc(n.createdAtText || "")}</div>
                    </div>
                  </div>
                  ${V2.icon("chev_right", 16)}
                </button>
              `;
            }).join("")}</div>
          `}
        `;
        box.querySelectorAll("[data-ncat]").forEach((b) => { b.onclick = () => { notiCat = b.dataset.ncat; draw(); }; });
        const raBtn = box.querySelector("#v2-noti-readall");
        if (raBtn) {
          raBtn.onclick = async () => {
            const rr = await V2.api("/api/v1/notifications/read", { method: "POST", body: JSON.stringify({}) });
            V2.state.unreadCount = Number((rr.data && rr.data.unreadCount) || 0);
            V2.syncTopAvatar();
            V2.toast("个人消息与公告已全部标为已读");
            draw();
          };
        }
        box.querySelectorAll("[data-nidx]").forEach((b) => {
          b.onclick = async () => {
            const n = list[Number(b.dataset.nidx)];
            if (!n) return;
            if (!n.read && n.id) {
              const rr = await V2.api("/api/v1/notifications/read", { method: "POST", body: JSON.stringify({ ids: [n.id] }) });
              n.read = true;
              V2.state.unreadCount = (rr.data && rr.data.unreadCount !== undefined) ? Number(rr.data.unreadCount || 0) : Math.max(0, V2.state.unreadCount - 1);
              V2.syncTopAvatar();
            }
            const tp = String(n.type || "");
            if (tp === "creator_feedback" || tp === "creator_feedback_reply") {
              V2.navigate("#/console/feedback");
              return;
            }
            if (n.hasBody) {
              const r = await V2.api(`/api/v1/notifications/${encodeURIComponent(n.id)}`);
              const body = (r.data && (r.data.body || (r.data.notification && r.data.notification.body))) || n.snippet || "暂无详情";
              V2.openSheet({ title: n.title || n.itemName || "通知详情", wide: true, bodyHtml: `<div style="font-size:14.5px;line-height:1.72;white-space:pre-wrap;">${V2.renderTextWithEmoji(body)}</div>` });
            } else if (n.itemId) {
              const st = String(n.itemId).startsWith("rpk_") ? "rpk" : "theme";
              V2.navigate(`#/item/${st}/${encodeURIComponent(n.itemId)}`);
            } else if (n.actorToken) {
              V2.navigate(`#/author/${encodeURIComponent(n.actorToken)}`);
            }
          };
        });
      } else {
        if (!V2.isAuthed()) {
          box.innerHTML = `<div class="v2-card v2-empty"><div class="v2-empty-title">登录后查看催更提醒</div><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-u-login">绑定手表</button></div>`;
          box.querySelector("#v2-u-login").onclick = openLoginSheet;
          return;
        }
        const [{ data }, ur] = await Promise.all([
          V2.api("/api/v1/notifications/urge"),
          V2.api("/api/v1/notifications/urge/read", { method: "POST" })
        ]);
        if (ur.data && ur.data.unreadCount !== undefined) {
          V2.state.unreadCount = Number(ur.data.unreadCount || 0);
          V2.syncTopAvatar();
        }
        const list = (data && (data.items || data.urges || data.notifications)) || [];
        box.innerHTML = list.length ? `<div class="v2-list-card">${list.map((u) => {
          const href = u.itemId ? `#/item/${String(u.itemId).startsWith("rpk_") ? "rpk" : "theme"}/${encodeURIComponent(u.itemId)}` : "#/console/works";
          return `
            <a href="${href}" class="v2-row-btn">
              <div><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><b>${V2.esc(u.itemName || u.title || "催更通知")}</b>${V2.renderVBadge(u.actorBadge, true)}</div><div style="font-size:13px;color:var(--ink-secondary);margin-top:2px;">${V2.renderTextWithEmoji(u.snippet || `${u.actorName || "有表友"} 催促你更新此作品`)}</div></div>
              <span style="font-size:12px;color:var(--ink-tertiary);flex-shrink:0;">${V2.esc(u.createdAtText || "")}</span>
            </a>
          `;
        }).join("")}</div>` : `<div class="v2-card v2-empty"><div class="v2-empty-title">暂无催更提醒</div></div>`;
      }
    }
    stage.querySelectorAll("[data-mtab]").forEach((b) => { b.onclick = () => { tab = b.dataset.mtab; draw(); }; });
    draw();
  }

  // ==================== 6B. DEDICATED ACTIVITY & EVENTS CENTER (#/events — Guest Preview + 2027 New Year + Code Redeem!) ====================
  async function renderEventsCenter(stage, seq) {
    V2.hideStickyBar();
    stage.innerHTML = `<div class="v2-skel" style="height:220px;"></div>`;
    const authed = V2.isAuthed();
    const evRes = await V2.api("/api/v1/credits/events");
    if (seq && !V2.isRouteActive(seq)) return;
    const events = (evRes.data && Array.isArray(evRes.data.events)) ? evRes.data.events : [];
    const directEvs = events.filter((e) => !e.hasTask);
    const taskEvs = events.filter((e) => e.hasTask);

    const renderEventCard = (ev) => {
      const eid = ev.eventId || ev.id || "";
      const hasTask = Boolean(ev.hasTask);
      const cur = Number(ev.taskCurrent || 0);
      const tgt = Math.max(1, Number(ev.taskTarget || 1));
      const pct = Math.min(100, Math.round((cur / tgt) * 100));
      return `
        <div class="v2-card" style="margin:0;display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <span class="v2-vbadge green">+${Number(ev.reward || 0)} Credit</span>
              <span style="font-size:11.5px;color:var(--ink-tertiary);">截止 ${V2.esc(ev.expiresAtText || "长期有效")} · 已领 ${Number(ev.claimedCount || 0)} 人</span>
            </div>
            <div style="font-size:16px;font-weight:800;letter-spacing:-0.015em;">${V2.esc(ev.title || ev.name)}</div>
            <div style="font-size:13px;color:var(--ink-secondary);margin-top:4px;line-height:1.58;">${V2.esc(ev.desc || "官方福利活动")}</div>
            ${hasTask ? `
              <div style="margin-top:10px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--ink-secondary);margin-bottom:4px;">
                  <span>${V2.esc(ev.taskLabel || "完成指定任务")}</span>
                  <b class="tabular">${cur} / ${tgt}</b>
                </div>
                <div class="v2-rbar-track"><div class="v2-rbar-fill" style="width:${pct}%"></div></div>
              </div>
            ` : ""}
          </div>
          <div style="display:flex;justify-content:flex-end;align-items:center;gap:8px;">
            ${ev.claimed
              ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" disabled>已领取 ✓</button>`
              : (ev.requiresCode
                ? `<button type="button" class="v2-btn v2-btn-outline v2-btn-sm" data-ev-focus-code="1">输入密语口令领取</button>`
                : `<button type="button" class="v2-btn ${hasTask && !ev.taskDone ? "v2-btn-outline" : "v2-btn-primary"} v2-btn-sm" data-evc-claim="${V2.esc(eid)}">${!authed ? "登录领取" : (hasTask && !ev.taskDone ? `待完成 (${cur}/${tgt})` : "立即领取")}</button>`)}
          </div>
        </div>
      `;
    };

    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <div>
          <h1 class="v2-sec-title" style="font-size:24px;">官方活动中心</h1>
          <div style="font-size:13px;color:var(--ink-secondary);margin-top:2px;">参与节日庆典、彩蛋密语与社区成长任务，免费赢取 Credit 社区积分</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${window.ToviNewYear2027 ? `<button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-evc-ny27">🎆 拆开 2027 新年彩蛋</button>` : ""}
          <a href="#/credits" class="v2-btn v2-btn-subtle v2-btn-sm">${V2.icon("coin", 15)}<span>签到与积分账本</span></a>
        </div>
      </div>

      <div class="v2-card" style="margin-bottom:18px;">
        <div class="v2-card-h"><span>福利口令 / 彩蛋密语兑换</span>${authed ? `<span class="tabular" style="font-size:13px;color:var(--accent-ink);font-weight:700;">当前余额 ${V2.state.credits} Credit</span>` : `<span style="font-size:12px;color:var(--ink-tertiary);">绑定手表后即可兑换</span>`}</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <input class="v2-input" id="v2-evc-code-inp" placeholder="输入官方活动口令或彩蛋密语（如 TOVI2027）" maxlength="32" style="flex:1;min-width:200px;" />
          <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-evc-code-go">立即兑换</button>
        </div>
      </div>

      ${directEvs.length ? `
        <section class="v2-sec">
          <div class="v2-sec-head"><h2 class="v2-sec-title">节日庆典与限时好礼 (${directEvs.length})</h2></div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:14px;">${directEvs.map(renderEventCard).join("")}</div>
        </section>
      ` : ""}

      ${taskEvs.length ? `
        <section class="v2-sec">
          <div class="v2-sec-head"><h2 class="v2-sec-title">长期社区成长任务 (${taskEvs.length})</h2></div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:14px;">${taskEvs.map(renderEventCard).join("")}</div>
        </section>
      ` : ""}

      ${!events.length ? `<div class="v2-card v2-empty"><div class="v2-empty-title">当前暂无进行中的活动</div><div>每天可前往「签到日历」免费领取 15~65 Credit！</div></div>` : ""}
    `;

    const nyBtn = stage.querySelector("#v2-evc-ny27");
    if (nyBtn) nyBtn.onclick = () => { if (window.ToviNewYear2027) { window.ToviNewYear2027.fireworks(); window.ToviNewYear2027.open(); } };

    stage.querySelectorAll("[data-ev-focus-code]").forEach((b) => {
      b.onclick = () => {
        const inp = stage.querySelector("#v2-evc-code-inp");
        if (inp) { inp.focus(); inp.scrollIntoView({ behavior: "smooth", block: "center" }); }
      };
    });

    stage.querySelector("#v2-evc-code-go").onclick = async () => {
      if (!V2.isAuthed()) { V2.toast("请先绑定手表登录后兑换福利口令"); openLoginSheet(); return; }
      const code = stage.querySelector("#v2-evc-code-inp").value.trim().toUpperCase();
      if (!code) { V2.toast("请输入福利口令"); return; }
      const r = await V2.api("/api/v1/credits/events/claim", { method: "POST", body: JSON.stringify({ code }) });
      V2.toast(r.ok ? `🎉 兑换成功！${(r.data && r.data.message) || ""}` : ((r.data && r.data.error) || "口令无效或已领取"));
      if (r.ok) { await V2.refreshSession(); renderEventsCenter(stage, seq); }
    };

    stage.querySelectorAll("[data-evc-claim]").forEach((b) => {
      b.onclick = async () => {
        if (!V2.isAuthed()) { V2.toast("请先绑定手表登录后领取活动福利"); openLoginSheet(); return; }
        const r = await V2.api("/api/v1/credits/events/claim", { method: "POST", body: JSON.stringify({ eventId: b.dataset.evcClaim }) });
        V2.toast(r.ok ? `🎉 领取成功！+${(r.data && r.data.reward) || ""} Credit` : ((r.data && r.data.error) || "领取失败"));
        if (r.ok) { await V2.refreshSession(); renderEventsCenter(stage, seq); }
      };
    });
  }

  // ==================== 7. CREDITS, CHECK-IN CALENDAR, GIFT CODES & BETA HUB (100% FIXED!) ====================
  const LEDGER_LABELS = {
    welcome: "新用户欢迎赠礼", checkin: "每日签到领取", event: "官方活动领取", event_claim: "官方活动领取",
    exchange: "兑换解锁作品", purchase_spend: "兑换解锁作品", ai_usage: "Tovi AI 智能助手抵扣",
    creator_incentive: "创作者激励分成", admin_adjust: "官方治理调整", admin_grant: "官方治理发放",
    admin_deduct: "官方治理核减", official_grant: "官方治理发放", official_deduct: "官方治理核减",
    refund: "违规作品退还", refund_buyer: "违规作品退还", clawback: "违规激励追回", refund_clawback: "违规激励追回"
  };

  async function renderCredits(stage, seq) {
    V2.hideStickyBar();
    if (!V2.isAuthed()) {
      stage.innerHTML = `<div class="v2-card v2-empty"><div class="v2-empty-title">绑定手表查看 Credit 积分与签到日历</div><button type="button" class="v2-btn v2-btn-primary" id="v2-cr-login">绑定手表</button></div>`;
      stage.querySelector("#v2-cr-login").onclick = openLoginSheet;
      return;
    }

    const [meRes, ledRes, calRes, betaRes] = await Promise.all([
      V2.api("/api/v1/credits/me"),
      V2.api("/api/v1/credits/ledger?limit=80"),
      V2.api("/api/v1/checkin/calendar"),
      V2.api("/api/v1/beta/mine")
    ]);
    if (seq && !V2.isRouteActive(seq)) return;

    const cObj = (meRes.data && (meRes.data.credits || meRes.data.wallet || meRes.data)) || {};
    const bal = Number(cObj.balance || 0);
    V2.state.credits = bal;
    const events = (meRes.data && Array.isArray(meRes.data.events)) ? meRes.data.events : [];
    const unlocked = (meRes.data && Array.isArray(meRes.data.unlockedWorks)) ? meRes.data.unlockedWorks : [];
    const allLedger = (ledRes.data && (ledRes.data.entries || ledRes.data.ledger || ledRes.data.items)) || [];
    const cal = (calRes.data && (calRes.data.calendar || calRes.data)) || {};
    // FIXED: backend returns monthCheckedDays & firstWeekday!
    const checkedArr = Array.isArray(cal.monthCheckedDays) ? cal.monthCheckedDays : (Array.isArray(cal.checkedDays) ? cal.checkedDays : []);
    const checkedDays = new Set(checkedArr.map(Number));
    const nowD = new Date();
    const daysInMonth = Number(cal.daysInMonth || new Date(nowD.getFullYear(), nowD.getMonth() + 1, 0).getDate());
    const firstWday = Number(cal.firstWeekday !== undefined ? cal.firstWeekday : new Date(nowD.getFullYear(), nowD.getMonth(), 1).getDay());
    const todayNum = Number(cal.todayDay || nowD.getDate());
    const betaOwned = (betaRes.data && Array.isArray(betaRes.data.owned)) ? betaRes.data.owned : [];
    const betaJoined = (betaRes.data && Array.isArray(betaRes.data.joined)) ? betaRes.data.joined : [];
    const betaWorks = betaOwned.concat(betaJoined);

    let ledgerFilter = "all";
    const matchLedger = (e, f) => {
      if (f === "all") return true;
      const k = String(e.kind || e.type || "").toLowerCase();
      if (f === "checkin") return k === "checkin";
      if (f === "event") return ["event", "event_claim", "welcome", "official_grant", "admin_grant"].includes(k);
      if (f === "exchange") return ["exchange", "purchase_spend", "ai_usage", "refund", "refund_buyer", "official_deduct"].includes(k);
      if (f === "creator") return ["creator_incentive", "clawback", "refund_clawback"].includes(k);
      return true;
    };

    stage.innerHTML = `
      <div class="v2-callout" style="margin-bottom:20px;">
        <div>
          <div style="font-size:11.5px;font-weight:700;letter-spacing:0.06em;color:var(--ink-tertiary);text-transform:uppercase;">TOVI CREDIT BALANCE</div>
          <div class="tabular" style="font-size:38px;font-weight:800;letter-spacing:-0.04em;line-height:1.12;margin:4px 0;">${bal} <span style="font-size:15px;font-weight:600;color:var(--ink-secondary);">Credit</span></div>
          <div style="font-size:13px;color:var(--ink-secondary);">本月已签到 <b>${checkedDays.size}</b> 天 · 每日签到随机领 15~65 Credit 与成长经验</div>
        </div>
        <button type="button" class="v2-btn v2-btn-primary" id="v2-do-checkin">${V2.icon("check", 18)}<span>${checkedDays.has(todayNum) ? "今日已签到" : "每日签到领积分"}</span></button>
      </div>

      <div class="v2-kpi-grid">
        <div class="v2-kpi"><div class="v2-kpi-val">${Number(cObj.totalEarned || 0)}</div><div class="v2-kpi-lbl">累计获取</div></div>
        <div class="v2-kpi"><div class="v2-kpi-val">${Number(cObj.totalSpent || 0)}</div><div class="v2-kpi-lbl">累计兑换消耗</div></div>
        <div class="v2-kpi"><div class="v2-kpi-val">${Number(cObj.totalCreatorIncentive || cObj.totalCreatorEarned || 0)}</div><div class="v2-kpi-lbl">创作者激励收益</div></div>
        <div class="v2-kpi"><div class="v2-kpi-val">${Math.max(Number(cObj.unlockedCount || 0), unlocked.length)}</div><div class="v2-kpi-lbl">永久已解锁作品</div></div>
      </div>

      <!-- Check-in Calendar Grid (Month Switcher + Total Checkins / Joined Days / Level!) -->
      <div class="v2-card">
        <div class="v2-card-h" style="flex-wrap:wrap;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-cal-prev" aria-label="上个月">‹</button>
            <span id="v2-cal-title">${nowD.getFullYear()} 年 ${nowD.getMonth() + 1} 月陪伴日历</span>
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-cal-next" aria-label="下个月">›</button>
          </div>
          <span class="tabular" id="v2-cal-meta" style="font-size:12.5px;color:var(--accent-ink);">连续 ${Number(cal.streak || cal.consecutiveDays || 0)} 天 · 累计 ${Number(cal.totalCheckins || checkedDays.size)} 天${cal.joinedDays ? ` · 相伴 ${cal.joinedDays} 天` : ""}${cal.level ? ` · Lv.${cal.level}` : ""}</span>
        </div>
        <div class="v2-cal-grid" style="margin-bottom:6px;">
          ${["日", "一", "二", "三", "四", "五", "六"].map((w) => `<div style="font-size:11.5px;font-weight:600;color:var(--ink-tertiary);padding:4px 0;">${w}</div>`).join("")}
        </div>
        <div class="v2-cal-grid" id="v2-cal-cells">
          ${Array.from({ length: firstWday }, () => `<div></div>`).join("")}
          ${Array.from({ length: daysInMonth }, (_, i) => {
            const d = i + 1;
            const cls = (checkedDays.has(d) ? " checked" : "") + (d === todayNum ? " today" : "");
            return `<div class="v2-cal-cell${cls}">${d}</div>`;
          }).join("")}
        </div>
      </div>

      <!-- Official Gift / Event Code Redeem + Events List -->
      <div class="v2-card">
        <div class="v2-card-h"><span>官方福利口令与限时活动</span></div>
        <div style="display:flex;gap:10px;margin-bottom:14px;">
          <input class="v2-input" id="v2-ev-code-inp" placeholder="输入官方福利口令码领取积分" maxlength="32" />
          <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-ev-code-go">口令兑换</button>
        </div>
        ${events.length ? events.map((ev) => {
          const eid = ev.eventId || ev.id || "";
          const hasTask = Boolean(ev.hasTask);
          const cur = Number(ev.taskCurrent || 0);
          const tgt = Math.max(1, Number(ev.taskTarget || 1));
          const pct = Math.min(100, Math.round((cur / tgt) * 100));
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-top:1px solid var(--divider);gap:12px;flex-wrap:wrap;">
              <div style="flex:1;min-width:190px;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <b>${V2.esc(ev.title || ev.name)}</b>
                  <span class="v2-vbadge green">+${Number(ev.reward || 0)} C</span>
                  ${hasTask ? `<span class="v2-vbadge ${ev.taskDone ? "green" : "gold"}">${ev.taskDone ? "任务已达成" : `进度 ${cur}/${tgt}`}</span>` : ""}
                </div>
                <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:3px;">${V2.esc(ev.desc || "官方限时福利活动")}</div>
                ${hasTask ? `<div class="v2-rbar-track" style="margin-top:6px;max-width:260px;"><div class="v2-rbar-fill" style="width:${pct}%"></div></div>` : ""}
              </div>
              ${ev.claimed
                ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" disabled>已领取</button>`
                : (ev.requiresCode
                  ? `<span style="font-size:12px;color:var(--ink-tertiary);">需上方输入口令</span>`
                  : `<button type="button" class="v2-btn ${hasTask && !ev.taskDone ? "v2-btn-outline" : "v2-btn-tonal"} v2-btn-sm" data-ev-claim="${V2.esc(eid)}">${hasTask && !ev.taskDone ? `待完成 (${cur}/${tgt})` : "立即领取"}</button>`)}
            </div>
          `;
        }).join("") : `<div style="font-size:13px;color:var(--ink-secondary);">当前暂无公开直领活动，可在上方输入官方口令兑换。</div>`}
      </div>

      <!-- Beta Hub & Redeem (Separated Owned vs Joined + Copy Invite Code!) -->
      <div class="v2-card">
        <div class="v2-card-h"><span>灰度内测通道 (${betaWorks.length})</span><a href="#/events" class="v2-btn v2-btn-subtle v2-btn-sm">前往活动中心</a></div>
        <div style="display:flex;gap:10px;margin-bottom:12px;">
          <input class="v2-input" id="v2-beta-inp" placeholder="输入创作者分享的 8 位内测邀请码" maxlength="20" />
          <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-beta-redeem">兑换加入</button>
        </div>
        ${betaOwned.length ? `
          <div style="font-size:12px;font-weight:700;color:var(--ink-secondary);margin:8px 0 6px;">我发布的内测 (${betaOwned.length})</div>
          <div class="v2-list-card" style="margin-bottom:10px;">
            ${betaOwned.map((bw) => {
              const bid = bw.itemId || bw.id || "";
              const st = (bw.itemKind === "rpk" || String(bid).startsWith("rpk_")) ? "rpk" : "theme";
              return `
                <div class="v2-row-btn" style="cursor:default;">
                  <a href="#/item/${st}/${encodeURIComponent(bid)}" style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
                    <img src="${V2.esc(bw.thumbUrl || bw.iconUrl || bw.previewUrl || "/assets/logo_128.png")}" style="width:40px;height:40px;border-radius:10px;object-fit:cover;flex-shrink:0;" alt="" />
                    <div style="min-width:0;">
                      <b style="display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(bw.name || bid)}</b>
                      <span style="font-size:12px;color:var(--ink-secondary);">${bw.inviteCode ? `邀请码 ${V2.esc(bw.inviteCode)}` : "我发布的内测"}</span>
                    </div>
                  </a>
                  ${bw.inviteCode ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" data-beta-copy="${V2.esc(bw.inviteCode)}">复制码</button>` : ""}
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}
        ${betaJoined.length ? `
          <div style="font-size:12px;font-weight:700;color:var(--ink-secondary);margin:8px 0 6px;">我参与的内测 (${betaJoined.length})</div>
          <div class="v2-list-card" style="margin-bottom:0;">
            ${betaJoined.map((bw) => {
              const bid = bw.itemId || bw.id || "";
              const st = (bw.itemKind === "rpk" || String(bid).startsWith("rpk_")) ? "rpk" : "theme";
              return `
                <a href="#/item/${st}/${encodeURIComponent(bid)}" class="v2-row-btn">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                    <img src="${V2.esc(bw.thumbUrl || bw.iconUrl || bw.previewUrl || "/assets/logo_128.png")}" style="width:40px;height:40px;border-radius:10px;object-fit:cover;flex-shrink:0;" alt="" />
                    <div style="min-width:0;">
                      <b style="display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(bw.name || bid)}</b>
                      <span style="font-size:12px;color:var(--ink-secondary);">已加入内测</span>
                    </div>
                  </div>
                  ${V2.icon("chev_right", 16)}
                </a>
              `;
            }).join("")}
          </div>
        ` : ""}
      </div>

      ${unlocked.length ? `
        <div class="v2-card">
          <div class="v2-card-h"><span>永久已解锁作品 (${unlocked.length})</span></div>
          <div class="v2-chip-row wrap-tags">${unlocked.map((u) => {
            const id = typeof u === "string" ? u : (u.targetId || u.itemId || u.id || "");
            const st = (typeof u === "object" && u.kind === "rpk") || String(id).startsWith("rpk_") ? "rpk" : "theme";
            const nm = typeof u === "object" ? (u.title || u.name || id) : id;
            return id ? `<a href="#/item/${st}/${encodeURIComponent(id)}" class="v2-chip">${V2.esc(nm)}</a>` : "";
          }).join("")}</div>
        </div>
      ` : ""}

      <div class="v2-card">
        <div class="v2-card-h">
          <span>近期积分流水</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-cr-leg-credits">《积分服务协议》</button>
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-cr-leg-creator">《创作者激励规范》</button>
            <a href="#/legal" class="v2-btn v2-btn-subtle v2-btn-sm">全部协议</a>
          </div>
        </div>
        <div class="v2-chip-row" style="margin-bottom:10px;" id="v2-led-filters">
          ${[["all", "全部"], ["checkin", "签到"], ["event", "活动"], ["exchange", "兑换消耗"], ["creator", "创作激励"]].map(([k, l]) => `<button type="button" class="v2-chip ${ledgerFilter === k ? "active" : ""}" data-lfil="${k}">${l}</button>`).join("")}
        </div>
        <div id="v2-led-list"></div>
      </div>
    `;

    function drawLedger() {
      const box = stage.querySelector("#v2-led-list");
      const rows = allLedger.filter((e) => matchLedger(e, ledgerFilter));
      stage.querySelectorAll("[data-lfil]").forEach((b) => b.classList.toggle("active", b.dataset.lfil === ledgerFilter));
      box.innerHTML = rows.length ? rows.map((e) => {
        const k = String(e.kind || e.type || "").toLowerCase();
        const title = e.note || e.reason || e.title || LEDGER_LABELS[k] || e.type || "积分变动";
        const delta = Number(e.delta !== undefined ? e.delta : (e.amount || 0));
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid var(--divider);font-size:13.5px;gap:10px;">
            <div><b>${V2.esc(title)}</b><div style="font-size:12px;color:var(--ink-tertiary);">${V2.esc(e.createdAtText || V2.fmtTs(e.ts || e.createdAt))}</div></div>
            <b class="tabular" style="color:${delta >= 0 ? "var(--ok)" : "var(--danger)"};flex-shrink:0;">${delta >= 0 ? "+" : ""}${delta}</b>
          </div>
        `;
      }).join("") : `<div style="font-size:13.5px;color:var(--ink-secondary);padding:12px 0;">暂无匹配流水记录</div>`;
    }
    drawLedger();
    stage.querySelectorAll("[data-lfil]").forEach((b) => { b.onclick = () => { ledgerFilter = b.dataset.lfil; drawLedger(); }; });

    const lc1 = stage.querySelector("#v2-cr-leg-credits");
    if (lc1) lc1.onclick = () => V2.openLegal("credits");
    const lc2 = stage.querySelector("#v2-cr-leg-creator");
    if (lc2) lc2.onclick = () => V2.openLegal("creator");
    // FIXED: single /api/v1/checkin call (server internally grants both XP + Credit, eliminating double-checkin race!)
    stage.querySelector("#v2-do-checkin").onclick = async () => {
      const r1 = await V2.api("/api/v1/checkin", { method: "POST" });
      if (r1.ok) {
        const rew = r1.data && r1.data.creditReward ? ` +${r1.data.creditReward} Credit` : "";
        V2.toast(`签到成功！经验与积分已到账${rew}`);
        renderCredits(stage, seq);
      } else {
        V2.toast((r1.data && r1.data.error) || "今天已经签到过啦");
      }
    };
    stage.querySelector("#v2-ev-code-go").onclick = async () => {
      const code = stage.querySelector("#v2-ev-code-inp").value.trim();
      if (!code) { V2.toast("请输入福利口令"); return; }
      const r = await V2.api("/api/v1/credits/events/claim", { method: "POST", body: JSON.stringify({ code }) });
      V2.toast(r.ok ? `兑换成功！${(r.data && r.data.message) || ""}` : ((r.data && r.data.error) || "口令无效或已领完"));
      if (r.ok) renderCredits(stage, seq);
    };
    stage.querySelectorAll("[data-ev-claim]").forEach((b) => {
      b.onclick = async () => {
        const r = await V2.api("/api/v1/credits/events/claim", { method: "POST", body: JSON.stringify({ eventId: b.dataset.evClaim }) });
        V2.toast(r.ok ? "活动积分领取成功！" : ((r.data && r.data.error) || "领取失败"));
        if (r.ok) renderCredits(stage, seq);
      };
    });
    stage.querySelector("#v2-beta-redeem").onclick = async () => {
      const code = stage.querySelector("#v2-beta-inp").value.trim().toUpperCase();
      if (!code) { V2.toast("请输入邀请码"); return; }
      const r = await V2.api("/api/v1/beta/redeem", { method: "POST", body: JSON.stringify({ code }) });
      V2.toast(r.ok ? "内测资格已解锁！" : ((r.data && r.data.error) || "邀请码无效或已过期"));
      if (r.ok) renderCredits(stage, seq);
    };
    stage.querySelectorAll("[data-beta-copy]").forEach((b) => {
      b.onclick = () => V2.copyText(b.dataset.betaCopy, "已复制内测邀请码");
    });
    // Interactive Check-in Calendar month switcher
    let calYear = nowD.getFullYear();
    let calMonth = nowD.getMonth() + 1;
    async function loadCalMonth(y, m) {
      const cr = await V2.api(`/api/v1/checkin/calendar?year=${y}&month=${m}`);
      if (!cr.ok || !cr.data) return;
      const mc = cr.data.calendar || cr.data;
      const arr = Array.isArray(mc.monthCheckedDays) ? mc.monthCheckedDays : (Array.isArray(mc.checkedDays) ? mc.checkedDays : []);
      const set = new Set(arr.map(Number));
      const dim = Number(mc.daysInMonth || new Date(y, m, 0).getDate());
      const fw = Number(mc.firstWeekday !== undefined ? mc.firstWeekday : new Date(y, m - 1, 1).getDay());
      const isCurM = (y === nowD.getFullYear() && m === nowD.getMonth() + 1);
      const tEl = stage.querySelector("#v2-cal-title");
      const cEl = stage.querySelector("#v2-cal-cells");
      if (tEl) tEl.textContent = `${y} 年 ${m} 月陪伴日历`;
      if (cEl) {
        cEl.innerHTML = Array.from({ length: fw }, () => `<div></div>`).join("") +
          Array.from({ length: dim }, (_, i) => {
            const d = i + 1;
            const cls = (set.has(d) ? " checked" : "") + (isCurM && d === todayNum ? " today" : "");
            return `<div class="v2-cal-cell${cls}">${d}</div>`;
          }).join("");
      }
    }
    const prevBtn = stage.querySelector("#v2-cal-prev");
    const nextBtn = stage.querySelector("#v2-cal-next");
    if (prevBtn) prevBtn.onclick = () => { calMonth -= 1; if (calMonth < 1) { calMonth = 12; calYear -= 1; } loadCalMonth(calYear, calMonth); };
    if (nextBtn) nextBtn.onclick = () => { calMonth += 1; if (calMonth > 12) { calMonth = 1; calYear += 1; } loadCalMonth(calYear, calMonth); };
  }

  // ==================== 8. SETTINGS (Full v1 Security/2FA/Email/QQBot/Reports/Apply/About Parity!) ====================
  function renderSettings(stage) {
    V2.hideStickyBar();
    const prefs = V2.getThemePrefs();
    const p = V2.state.profile || {};

    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:14px;">
        <div>
          <h1 class="v2-sec-title" style="font-size:24px;">设置与偏好</h1>
          <p class="v2-sec-sub">外观、版本切换、手表管理、账号安全（2FA / 邮箱 / 改密）、认证申请与指南</p>
        </div>
      </div>

      <div class="v2-callout" style="margin-bottom:20px;">
        <div>
          <div style="font-size:15.5px;font-weight:700;">Tovi Play 2.0 新版官网（当前默认）</div>
          <div style="font-size:13px;color:var(--ink-secondary);margin-top:3px;">已面向全体用户正式开放，与经典旧版完全共享账号、手表与数据；如需随时可一键无损切回经典旧版。</div>
        </div>
        <button type="button" class="v2-btn v2-btn-outline v2-btn-sm" id="v2-set-back-v1">${V2.icon("swap", 16)}<span>切回经典旧版 (v1)</span></button>
      </div>

      <div class="v2-card">
        <div class="v2-card-h"><span>外观与品牌色（与旧版双向同步）</span></div>
        <div style="margin-bottom:14px;">
          <div class="v2-label" style="margin-bottom:8px;">明暗模式</div>
          <div class="v2-seg">
            ${[["light", "纯净浅色"], ["dark", "深邃近黑"], ["system", "跟随系统"]].map(([k, l]) => `<button type="button" class="v2-seg-btn ${prefs.mode === k ? "active" : ""}" data-tmode="${k}">${l}</button>`).join("")}
          </div>
        </div>
        <div>
          <div class="v2-label" style="margin-bottom:8px;">主色调</div>
          <div class="v2-accent-dots">
            ${[
              ["emerald", "Google Play 翡翠绿", "#01875F"],
              ["vermilion", "Tovi 品牌朱红", "#D84326"],
              ["blue", "Apple 极简蓝", "#0071E3"],
              ["graphite", "极简石墨黑", "#1D1D1F"]
            ].map(([id, lbl, col]) => `<button type="button" class="v2-accent-dot ${prefs.accent === id ? "active" : ""}" data-tacc="${id}"><span class="v2-swatch" style="background:${col}"></span>${lbl}</button>`).join("")}
          </div>
        </div>
      </div>

      ${V2.isAuthed() ? `
        <div class="v2-card">
          <div class="v2-card-h"><span>个人资料、主页封面与隐私</span></div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="v2-field"><label class="v2-label">昵称</label><input class="v2-input" id="v2-set-nick" value="${V2.esc(p.nickname || "")}" maxlength="20" /></div>
            <div class="v2-field">
              <label class="v2-label">个人简介（最多 80 字，支持手表原生表情）</label>
              <div style="display:flex;gap:8px;">
                <input class="v2-input" id="v2-set-bio" value="${V2.esc(p.bio || "")}" maxlength="80" style="flex:1;" />
                <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-bio-em-btn">${V2.icon("smile", 16)}</button>
              </div>
              <div id="v2-bio-em-panel" class="v2-emoji-grid hidden">${V2.buildEmojiPickerHtml()}</div>
            </div>
            <div>
              <div class="v2-label" style="margin-bottom:6px;">主页默认渐变封面</div>
              <div class="v2-chip-row" style="padding:0;">
                ${[["sunset", "暮光暖棕"], ["aurora", "极光青绿"], ["midnight", "午夜石墨"], ["sakura", "雾粉晚樱"], ["forest", "深林松绿"]].map(([k, l]) => `<button type="button" class="v2-chip ${(p.coverPreset || "sunset") === k ? "active" : ""}" data-cov-pre="${k}">${l}</button>`).join("")}
              </div>
            </div>
            <div class="v2-toggle-grid">
              ${V2.ui.switchHtml({ id: "v2-set-pub-fw", label: "公开我的关注列表", desc: "允许其他表友在主页查看你的关注", checked: p.showFollowingPublic === true, row: true })}
              ${V2.ui.switchHtml({ id: "v2-set-pub-fr", label: "公开我的粉丝列表", desc: "允许其他表友查看关注你的人", checked: p.showFollowersPublic !== false, row: true })}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-set-savep">保存资料</button>
              <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-set-hf">选择全站头像框</button>
            </div>
          </div>
        </div>

        <div class="v2-list-card">
          <button type="button" class="v2-row-btn" id="v2-sec-pwd"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("lock", 18)}<b>设置 / 修改账号密码</b></span>${V2.icon("chev_right", 16)}</button>
          <button type="button" class="v2-row-btn" id="v2-sec-email"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("shield", 18)}<b>绑定与验证 QQ 邮箱</b></span><span style="font-size:12px;color:var(--ink-secondary);">${p.emailVerified ? "已验证" : "未绑定"}</span></button>
          <button type="button" class="v2-row-btn" id="v2-sec-2fa"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("qr", 18)}<b>两步验证 (2FA TOTP)</b></span><span style="font-size:12px;color:${p.totpEnabled ? "var(--ok)" : "var(--ink-secondary)"};">${p.totpEnabled ? "已开启" : "未开启"}</span></button>
          <button type="button" class="v2-row-btn" id="v2-sec-qqbot"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("chat", 18)}<b>QQ 机器人绑定与护眼模式</b></span>${V2.icon("chev_right", 16)}</button>
          <button type="button" class="v2-row-btn" id="v2-sec-dev"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("watch", 18)}<b>手表设备信息、硬件诊断与兼容自检</b></span>${V2.icon("chev_right", 16)}</button>
          <button type="button" class="v2-row-btn" id="v2-sec-rep"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("flag", 18)}<b>我的举报与作品申诉记录</b></span>${V2.icon("chev_right", 16)}</button>
          <a href="#/apply" class="v2-row-btn"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("award", 18)}<b>开发者认证与子管理员招募中心</b></span>${V2.icon("chev_right", 16)}</a>
          <button type="button" class="v2-row-btn" id="v2-sec-revoke"><span style="display:flex;align-items:center;gap:10px;color:var(--danger);">${V2.icon("shield", 18)}<b>一键踢出所有网页登录会话</b></span>${V2.icon("chev_right", 16)}</button>
        </div>

        <div class="v2-card">
          <div class="v2-card-h"><span>已绑定手表 (${V2.state.watches.length})</span><button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-set-addw">绑定新手表</button></div>
          <div class="v2-list-card" style="margin-bottom:0;">
            ${V2.state.watches.map((w) => `
              <div class="v2-row-btn" style="cursor:default;flex-wrap:wrap;">
                <div>
                  <b>${V2.esc(w.alias || "我的手表")}</b>
                  <span style="font-size:12px;color:var(--ink-secondary);margin-left:6px;font-family:var(--font-mono);">${V2.formatTok(w.token)}</span>
                  ${w.token === V2.state.activeToken ? `<span class="v2-vbadge green" style="margin-left:6px;">当前使用</span>` : ""}
                </div>
                <div style="display:flex;gap:6px;">
                  ${w.token !== V2.state.activeToken ? `<button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" data-sw-tok="${V2.esc(w.token)}">切换</button>` : ""}
                  <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" data-ren-tok="${V2.esc(w.token)}" data-ren-cur="${V2.esc(w.alias || "")}">改备注</button>
                  <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" data-rm-tok="${V2.esc(w.token)}" style="color:var(--danger);">退出</button>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}

      <div class="v2-card">
        <div class="v2-card-h"><span>阅读舒适度、显示密度与本地数据</span></div>
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <div class="v2-label" style="margin-bottom:8px;">全局阅读字号缩放</div>
            <div class="v2-seg">
              ${[["std", "标准 100%"], ["relaxed", "舒适 106%"], ["large", "大字 112%"]].map(([k, l]) => `<button type="button" class="v2-seg-btn ${(V2.getReadPrefs().fontScale || "std") === k ? "active" : ""}" data-fscale="${k}">${l}</button>`).join("")}
            </div>
          </div>
          ${V2.ui.switchHtml({ id: "v2-set-compact", label: "紧凑卡片网格密度", desc: "在商店列表与搜索页展示更多作品", checked: Boolean(V2.getReadPrefs().compactGrid), row: true })}
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-set-exp">导出偏好配置 (JSON)</button>
            <label class="v2-btn v2-btn-subtle v2-btn-sm" style="cursor:pointer;">导入偏好配置<input type="file" id="v2-set-imp" accept=".json,application/json" class="v2-sr-only" /></label>
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-set-clr" style="color:var(--danger);">清理本地缓存</button>
          </div>
        </div>
      </div>

      ${V2.isAuthed() ? `<div id="v2-pm-settings-host"></div>` : ""}

      <div class="v2-list-card">
        <button type="button" class="v2-row-btn" id="v2-set-guide"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("help", 18)}<b>机型兼容与使用指南</b></span>${V2.icon("chev_right", 16)}</button>
        <button type="button" class="v2-row-btn" id="v2-set-legal"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("shield", 18)}<b>用户协议、隐私政策与分发办法</b></span>${V2.icon("chev_right", 16)}</button>
        <a href="https://github.com/Yonyuan123/Tovi-Play" target="_blank" rel="noopener" class="v2-row-btn" id="v2-set-github" style="text-decoration:none;color:inherit;"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("globe", 18)}<span><b>GitHub 开源仓库（GNU AGPL-3.0）</b><span style="display:block;font-size:12px;font-weight:500;color:var(--ink-secondary);margin-top:1px;">github.com/Yonyuan123/Tovi-Play</span></span></span>${V2.icon("external", 16)}</a>
        <button type="button" class="v2-row-btn" id="v2-set-about"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("watch", 18)}<b>关于 Tovi Play、手表客户端下载与交流群</b></span>${V2.icon("chev_right", 16)}</button>
        <button type="button" class="v2-row-btn" id="v2-set-donate"><span style="display:flex;align-items:center;gap:10px;">${V2.icon("heart", 18)}<b>自愿赞赏支持 Tovi Play 服务器运维</b></span>${V2.icon("chev_right", 16)}</button>
      </div>
    `;

    V2.ui.mountAll(stage);
    const pmSetHost = stage.querySelector("#v2-pm-settings-host");
    if (pmSetHost && window.ToviPM) window.ToviPM.mountSettingsCard(pmSetHost);
    stage.querySelector("#v2-set-back-v1").onclick = () => V2.switchToClassicV1();
    stage.querySelectorAll("[data-tmode]").forEach((b) => { b.onclick = () => { V2.applyTheme(b.dataset.tmode, V2.getThemePrefs().accent); renderSettings(stage); }; });
    stage.querySelectorAll("[data-tacc]").forEach((b) => { b.onclick = () => { V2.applyTheme(V2.getThemePrefs().mode, b.dataset.tacc); renderSettings(stage); }; });
    stage.querySelectorAll("[data-fscale]").forEach((b) => {
      b.onclick = () => {
        const rp = V2.getReadPrefs();
        rp.fontScale = b.dataset.fscale;
        V2.saveReadPrefs(rp);
        renderSettings(stage);
      };
    });
    const cmpSw = stage.querySelector("#v2-set-compact");
    if (cmpSw) cmpSw.onchange = () => {
      const rp = V2.getReadPrefs();
      rp.compactGrid = cmpSw.checked;
      V2.saveReadPrefs(rp);
      V2.toast(cmpSw.checked ? "已开启紧凑卡片网格" : "已恢复标准网格间距");
    };
    stage.querySelector("#v2-set-exp").onclick = () => {
      const dump = {
        theme: V2.getThemePrefs(),
        readPrefs: V2.getReadPrefs(),
        exportedAt: new Date().toISOString()
      };
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
      const u = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = u;
      a.download = "tovi_play_prefs.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 1500);
      V2.toast("偏好配置已导出");
    };
    stage.querySelector("#v2-set-imp").onchange = (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const j = JSON.parse(String(rd.result || "{}"));
          if (j.theme) V2.applyTheme(j.theme.mode, j.theme.accent);
          if (j.readPrefs) V2.saveReadPrefs(j.readPrefs);
          V2.toast("偏好配置已导入并生效");
          renderSettings(stage);
        } catch (_) {
          V2.toast("配置文件格式无效");
        }
      };
      rd.readAsText(f);
    };
    stage.querySelector("#v2-set-clr").onclick = async () => {
      const yes = await V2.confirm("清理本地缓存", "将清除本地缓存的 AI 对话记录与界面偏好（不会退出已绑定的手表账号），确认继续？", { danger: true, okText: "确认清理" });
      if (!yes) return;
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith("tovi_ai_threads_") || k === "tovi_web_read_prefs_v5") localStorage.removeItem(k);
      });
      V2.applyReadPrefs();
      V2.toast("本地缓存已清理");
      renderSettings(stage);
    };

    if (V2.isAuthed()) {
      V2.bindEmojiPicker(stage.querySelector("#v2-bio-em-btn"), stage.querySelector("#v2-bio-em-panel"), stage.querySelector("#v2-set-bio"));
      let chosenCoverPreset = p.coverPreset || "sunset";
      stage.querySelectorAll("[data-cov-pre]").forEach((b) => {
        b.onclick = () => {
          chosenCoverPreset = b.dataset.covPre;
          stage.querySelectorAll("[data-cov-pre]").forEach((x) => x.classList.toggle("active", x.dataset.covPre === chosenCoverPreset));
        };
      });

      stage.querySelector("#v2-set-addw").onclick = openLoginSheet;
      stage.querySelector("#v2-set-savep").onclick = async () => {
        const r = await V2.api("/api/v1/profile", {
          method: "POST",
          body: JSON.stringify({
            nickname: stage.querySelector("#v2-set-nick").value.trim(),
            bio: stage.querySelector("#v2-set-bio").value.trim(),
            coverPreset: chosenCoverPreset,
            showFollowingPublic: stage.querySelector("#v2-set-pub-fw").checked,
            showFollowersPublic: stage.querySelector("#v2-set-pub-fr").checked
          })
        });
        V2.toast(r.ok ? "个人资料已更新" : ((r.data && r.data.error) || "保存失败"));
        if (r.ok) await V2.refreshSession();
      };
      stage.querySelector("#v2-set-hf").onclick = openHeadframeSheet;

      // Password Set / Change (FIXED: sends accountName + confirms password!)
      stage.querySelector("#v2-sec-pwd").onclick = () => {
        V2.openSheet({
          title: "设置 / 修改登录账号与密码",
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="v2-field"><label class="v2-label">自定义登录账号（3-24 位字母/数字/下划线）</label><input class="v2-input" id="v2-sp-acc" value="${V2.esc(p.accountName || "")}" maxlength="24" placeholder="例如：tovi_user01" /></div>
              <div class="v2-field"><label class="v2-label">新登录密码（至少 6 位）</label><input type="password" class="v2-input" id="v2-sp-pwd" maxlength="64" /></div>
              <div class="v2-field"><label class="v2-label">确认新密码</label><input type="password" class="v2-input" id="v2-sp-pwd2" maxlength="64" /></div>
            </div>
          `,
          footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-sp-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-sp-ok">保存密码</button>`,
          onMount: (sh) => {
            sh.querySelector("#v2-sp-no").onclick = V2.closeSheet;
            sh.querySelector("#v2-sp-ok").onclick = async () => {
              const accountName = sh.querySelector("#v2-sp-acc").value.trim();
              const password = sh.querySelector("#v2-sp-pwd").value;
              const password2 = sh.querySelector("#v2-sp-pwd2").value;
              if (!accountName) { V2.toast("请填写登录账号名"); return; }
              if (password.length < 6) { V2.toast("密码至少 6 位"); return; }
              if (password !== password2) { V2.toast("两次输入的密码不一致"); return; }
              const r = await V2.api("/api/v1/profile/password", {
                method: "POST",
                body: JSON.stringify({ accountName, password })
              });
              V2.closeSheet();
              V2.toast(r.ok ? "账号密码已保存！" : ((r.data && r.data.error) || "保存失败"));
              if (r.ok) await V2.refreshSession();
            };
          }
        });
      };

      // QQ Email Bind & Verify
      stage.querySelector("#v2-sec-email").onclick = () => {
        V2.openSheet({
          title: "绑定并验证 QQ 邮箱",
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="v2-field"><label class="v2-label">QQ 邮箱地址</label>
                <div style="display:flex;gap:8px;"><input class="v2-input" id="v2-em-addr" placeholder="123456@qq.com" /><button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-em-send">发验证码</button></div>
              </div>
              <div class="v2-field"><label class="v2-label">6 位邮件验证码</label><input class="v2-input" id="v2-em-code" maxlength="8" /></div>
            </div>
          `,
          footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-em-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-em-ok">验证绑定</button>`,
          onMount: (sh) => {
            sh.querySelector("#v2-em-no").onclick = V2.closeSheet;
            sh.querySelector("#v2-em-send").onclick = async () => {
              const r = await V2.api("/api/v1/profile/email/send", { method: "POST", body: JSON.stringify({ email: sh.querySelector("#v2-em-addr").value.trim() }) });
              V2.toast(r.ok ? "验证码已发送" : ((r.data && r.data.error) || "发送失败"));
            };
            sh.querySelector("#v2-em-ok").onclick = async () => {
              const r = await V2.api("/api/v1/profile/email/verify", { method: "POST", body: JSON.stringify({ email: sh.querySelector("#v2-em-addr").value.trim(), code: sh.querySelector("#v2-em-code").value.trim() }) });
              V2.closeSheet();
              V2.toast(r.ok ? "邮箱绑定成功！" : ((r.data && r.data.error) || "验证失败"));
              if (r.ok) { await V2.refreshSession(); renderSettings(stage); }
            };
          }
        });
      };

      // 2FA TOTP Setup / Disable (FIXED: checks p.totpEnabled first so active 2FA secret is never overwritten!)
      stage.querySelector("#v2-sec-2fa").onclick = async () => {
        const alreadyOn = Boolean(p.totpEnabled);
        let d = {};
        if (!alreadyOn) {
          const r = await V2.api("/api/v1/profile/2fa/setup", { method: "POST" });
          d = r.data || {};
        }
        V2.openSheet({
          title: alreadyOn ? "管理已开启的两步验证 (2FA)" : "开启两步验证 (2FA TOTP)",
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:12px;">
              ${alreadyOn
                ? `<div style="padding:12px 14px;border-radius:var(--r-sm);background:var(--ok-soft);color:var(--ok);font-size:13.5px;font-weight:600;">当前账号已开启 TOTP 动态口令保护。如需关闭，请输入手机验证器当前 6 位口令。</div>`
                : `
                  ${d.qrDataUrl ? `<img src="${V2.esc(d.qrDataUrl)}" style="width:180px;margin:0 auto;border-radius:var(--r-sm);" alt="2FA QR" />` : ""}
                  ${d.secret ? `<div style="font-size:13px;text-align:center;">密钥：<code style="font-family:var(--font-mono);font-weight:700;">${V2.esc(d.secret)}</code></div>` : `<div style="font-size:13px;color:var(--ink-secondary);">${V2.esc(d.error || "请使用 Authenticator 扫码并输入 6 位口令完成启用。")}</div>`}
                `}
              <div class="v2-field"><label class="v2-label">验证器 6 位动态口令</label><input class="v2-input" id="v2-2fa-code" maxlength="8" placeholder="输入 6 位数字" /></div>
            </div>
          `,
          footHtml: alreadyOn
            ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-2fa-no">取消</button><button type="button" class="v2-btn v2-btn-danger v2-btn-sm" id="v2-2fa-off">验证并关闭 2FA</button>`
            : `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-2fa-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-2fa-on">验证并启用</button>`,
          onMount: (sh) => {
            sh.querySelector("#v2-2fa-no").onclick = V2.closeSheet;
            const onBtn = sh.querySelector("#v2-2fa-on");
            if (onBtn) onBtn.onclick = async () => {
              const vr = await V2.api("/api/v1/profile/2fa/verify", { method: "POST", body: JSON.stringify({ code: sh.querySelector("#v2-2fa-code").value.trim() }) });
              V2.closeSheet();
              V2.toast(vr.ok ? "2FA 两步验证已开启！" : ((vr.data && vr.data.error) || "口令错误"));
              if (vr.ok) { await V2.refreshSession(); renderSettings(stage); }
            };
            const offBtn = sh.querySelector("#v2-2fa-off");
            if (offBtn) offBtn.onclick = async () => {
              const vr = await V2.api("/api/v1/profile/2fa/disable", { method: "POST", body: JSON.stringify({ code: sh.querySelector("#v2-2fa-code").value.trim() }) });
              V2.closeSheet();
              V2.toast(vr.ok ? "已关闭 2FA" : ((vr.data && vr.data.error) || "操作失败"));
              if (vr.ok) { await V2.refreshSession(); renderSettings(stage); }
            };
          }
        });
      };

      // QQ Bot Binding (Full Interactive Parity: bind-code + 180s countdown + unbind + minor eye-care switch!)
      stage.querySelector("#v2-sec-qqbot").onclick = async () => {
        let cdTimer = null;
        const openBotSheet = async () => {
          const r = await V2.api("/api/v1/qqbot/my-binding");
          const d = r.data || {};
          V2.openSheet({
            title: "QQ 机器人绑定与青少年护眼模式",
            onClose: () => { if (cdTimer) { clearInterval(cdTimer); cdTimer = null; } },
            bodyHtml: `
              <div style="display:flex;flex-direction:column;gap:14px;">
                <div style="padding:14px;border-radius:var(--r-md);background:var(--bg-subtle);font-size:13.5px;line-height:1.65;">
                  ${d.bound
                    ? `<div>绑定状态：<b style="color:var(--ok);">已绑定</b></div><div>关联标识：<code style="font-family:var(--font-mono);">${V2.esc(d.maskedQQOpenId || d.qqMasked || d.qq || "已关联")}</code></div>`
                    : `<div>当前尚未绑定 QQ 机器人。点击下方生成 4 位限时绑定码，在 QQ 群艾特或私信 Tovi 机器人发送 <code>/绑定 4位码</code> 即可关联。</div>`}
                </div>
                <div id="v2-qqb-code-box" class="hidden" style="padding:14px;border-radius:var(--r-md);background:var(--accent-soft);color:var(--accent-ink);text-align:center;">
                  <div style="font-size:12px;font-weight:600;">请在 QQ 内发送以下指令（<span id="v2-qqb-cd">180</span> 秒内有效）</div>
                  <div id="v2-qqb-cmd" class="tabular" style="font-size:22px;font-weight:800;font-family:var(--font-mono);margin:6px 0;"></div>
                  <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-qqb-copy">复制绑定指令</button>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-qqb-gen">${d.bound ? "重新生成绑定码" : "生成 4 位绑定码"}</button>
                  ${d.bound ? `<button type="button" class="v2-btn v2-btn-danger v2-btn-sm" id="v2-qqb-unbind">解除绑定</button>` : ""}
                </div>
                ${V2.ui.switchHtml({ id: "v2-qqb-eye", label: "青少年护眼提醒模式", desc: "开启后在夜间时段减少机器人非必要打扰并提醒护眼", checked: Boolean(d.eyeCareMode), row: true })}
              </div>
            `,
            onMount: (sh) => {
              let lastCmd = "";
              sh.querySelector("#v2-qqb-gen").onclick = async () => {
                const gr = await V2.api("/api/v1/qqbot/bind-code", { method: "POST", body: JSON.stringify({}) });
                if (!gr.ok || !gr.data || !gr.data.code) { V2.toast((gr.data && gr.data.error) || "生成失败"); return; }
                lastCmd = `/绑定 ${gr.data.code}`;
                const cbox = sh.querySelector("#v2-qqb-code-box");
                const ccmd = sh.querySelector("#v2-qqb-cmd");
                const ccd = sh.querySelector("#v2-qqb-cd");
                cbox.classList.remove("hidden");
                ccmd.textContent = lastCmd;
                let left = Number(gr.data.ttlSec || 180);
                ccd.textContent = String(left);
                if (cdTimer) clearInterval(cdTimer);
                cdTimer = setInterval(() => {
                  left = Math.max(0, left - 1);
                  ccd.textContent = String(left);
                  if (left <= 0) { clearInterval(cdTimer); cdTimer = null; }
                }, 1000);
              };
              sh.querySelector("#v2-qqb-copy").onclick = () => V2.copyText(lastCmd, "已复制绑定指令");
              const ub = sh.querySelector("#v2-qqb-unbind");
              if (ub) ub.onclick = async () => {
                const ur = await V2.api("/api/v1/qqbot/unbind", { method: "POST" });
                V2.toast(ur.ok ? "已解除 QQ 机器人绑定" : ((ur.data && ur.data.error) || "解绑失败"));
                if (ur.ok) openBotSheet();
              };
              sh.querySelector("#v2-qqb-eye").onchange = async (ev) => {
                const er = await V2.api("/api/v1/qqbot/minor-guard", { method: "POST", body: JSON.stringify({ eyeCareMode: ev.target.checked }) });
                V2.toast(er.ok ? (ev.target.checked ? "已开启护眼模式" : "已关闭护眼模式") : "设置失败");
              };
            }
          });
        };
        openBotSheet();
      };

      // Watch Device Info, Diagnostics & Compat Self-Check (Full Snapshot + Real Badge/Detail!)
      stage.querySelector("#v2-sec-dev").onclick = async () => {
        const [dRes, cRes, dgRes, bRes] = await Promise.all([
          V2.api("/api/v1/watch/device-info"),
          V2.api("/api/v1/watch/compat-check"),
          V2.api(`/api/v1/watch/${encodeURIComponent(V2.state.activeToken)}/diag`),
          V2.api("/api/v1/watch/binding-status")
        ]);
        const snap = (dRes.data && dRes.data.snapshot) || {};
        const wInfo = (dRes.data && dRes.data.watch) || {};
        const cmp = (cRes.data && (cRes.data.report || cRes.data)) || {};
        const diag = (dgRes.data && (dgRes.data.diag || dgRes.data)) || {};
        const matrix = Array.isArray(cmp.matrix) ? cmp.matrix : [];
        const advice = Array.isArray(cmp.advice) ? cmp.advice : [];
        const screenStr = snap.screen || cmp.screen || (snap.screenWidth && snap.screenHeight ? `${snap.screenWidth}×${snap.screenHeight}` : (diag.screen && diag.screen.width ? `${diag.screen.width}×${diag.screen.height}` : "240×240"));
        const batStr = snap.battery !== undefined && snap.battery !== null ? `${snap.battery}%${snap.charging ? " (充电中)" : ""}` : "—";
        const devCnt = (bRes.data && bRes.data.deviceCount !== undefined) ? `${bRes.data.deviceCount} 台网页会话` : "—";
        V2.openSheet({
          title: "手表设备信息与兼容自检",
          wide: true,
          bodyHtml: `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px;padding:14px;border-radius:var(--r-md);background:var(--bg-subtle);font-size:13px;margin-bottom:14px;">
              <div><span style="color:var(--ink-secondary);">手表型号</span><br/><b>${V2.esc(wInfo.model || snap.model || "未上报")}</b></div>
              <div><span style="color:var(--ink-secondary);">系统固件</span><br/><b>${V2.esc(wInfo.firmware || snap.osVersion || snap.firmware || "未上报")}</b></div>
              <div><span style="color:var(--ink-secondary);">屏幕分辨率</span><br/><b class="tabular">${V2.esc(screenStr)}</b></div>
              <div><span style="color:var(--ink-secondary);">兼容评分</span><br/><b class="tabular">${cmp.score !== undefined ? `${cmp.score} 分` : "—"} ${cmp.tier ? `(${V2.esc(cmp.tier)})` : ""}</b></div>
              <div><span style="color:var(--ink-secondary);">电量 / 存储</span><br/><b class="tabular">${V2.esc(batStr)}${snap.storageText ? ` · ${V2.esc(snap.storageText)}` : ""}</b></div>
              <div><span style="color:var(--ink-secondary);">客户端 / 活跃会话</span><br/><b>${V2.esc(snap.appVersion || "—")} · ${V2.esc(devCnt)}</b></div>
            </div>
            ${matrix.length ? `
              <div style="margin-bottom:14px;">
                <div style="font-weight:700;font-size:13.5px;margin-bottom:8px;">安装与功能兼容矩阵</div>
                <div style="display:flex;flex-direction:column;gap:6px;">
                  ${matrix.map((m) => {
                    const stLbl = m.badge || m.statusLabel || (m.status === "ok" ? "完美支持" : (m.status === "warn" ? "部分受限" : (m.status === "no" ? "固件不支持" : (m.ok ? "支持" : "受限"))));
                    const stCol = m.status === "ok" || m.ok ? "var(--ok)" : (m.status === "warn" ? "#D97706" : "var(--danger)");
                    return `<div style="padding:8px 12px;border-radius:var(--r-sm);background:var(--bg-subtle);font-size:13px;"><div style="display:flex;justify-content:space-between;gap:8px;"><span>${V2.esc(m.label || m.name || m.key)}</span><b style="color:${stCol};">${V2.esc(stLbl)}</b></div>${m.detail ? `<div style="font-size:11.5px;color:var(--ink-secondary);margin-top:3px;">${V2.esc(m.detail)}</div>` : ""}</div>`;
                  }).join("")}
                </div>
              </div>
            ` : ""}
            ${advice.length ? `<div style="font-size:13.5px;color:var(--ink-secondary);line-height:1.68;">${advice.map((t) => `• ${V2.esc(typeof t === "string" ? t : (t.text || t.title || ""))}`).join("<br/>")}</div>` : `<div style="font-size:13px;color:var(--ink-secondary);">在手表端打开 Tovi Play「设置 → 硬件自检上报」即可同步最新真机参数。</div>`}
          `
        });
      };

      // My Reports & Work Appeals Tracking Center
      stage.querySelector("#v2-sec-rep").onclick = async () => {
        const [rRes, aRes] = await Promise.all([
          V2.api("/api/v1/reports/mine"),
          V2.api("/api/v1/work-appeals/mine")
        ]);
        const reps = (rRes.data && (rRes.data.reports || rRes.data.items)) || [];
        const apls = (aRes.data && (aRes.data.appeals || aRes.data.items)) || [];
        V2.openSheet({
          title: "我的举报与作品申诉记录",
          wide: true,
          bodyHtml: `
            <div style="margin-bottom:18px;">
              <div style="font-weight:700;font-size:14px;margin-bottom:8px;">我的作品申诉 (${apls.length})</div>
              ${apls.length ? apls.map((a) => `
                <div style="padding:12px;border-radius:var(--r-sm);background:var(--bg-subtle);margin-bottom:8px;font-size:13px;">
                  <div style="display:flex;justify-content:space-between;gap:8px;"><b>${V2.esc(a.itemName || a.itemId)}</b><span class="v2-vbadge purple">${V2.esc(a.statusLabel || a.status || "处理中")}</span></div>
                  <div style="color:var(--ink-secondary);margin-top:4px;">${V2.esc(a.rebuttal || "")}</div>
                  ${a.reviewNote ? `<div style="margin-top:6px;color:var(--accent-ink);">复核回复：${V2.esc(a.reviewNote)}</div>` : ""}
                </div>
              `).join("") : `<div style="font-size:13px;color:var(--ink-secondary);">暂无作品申诉记录</div>`}
            </div>
            <div>
              <div style="font-weight:700;font-size:14px;margin-bottom:8px;">我提交的违规举报 (${reps.length})</div>
              ${reps.length ? reps.map((rp) => `
                <div style="padding:12px;border-radius:var(--r-sm);background:var(--bg-subtle);margin-bottom:8px;font-size:13px;">
                  <div style="display:flex;justify-content:space-between;gap:8px;"><b>${V2.esc(rp.itemName || rp.itemId)}</b><span class="v2-vbadge blue">${V2.esc(rp.statusLabel || rp.status || "待核查")}</span></div>
                  <div style="color:var(--ink-secondary);margin-top:4px;">${V2.esc(rp.detail || "")}</div>
                </div>
              `).join("") : `<div style="font-size:13px;color:var(--ink-secondary);">暂无违规举报记录</div>`}
            </div>
          `
        });
      };

      // Revoke All Web Sessions (clears local session cleanly too!)
      stage.querySelector("#v2-sec-revoke").onclick = async () => {
        const yes = await V2.confirm("踢出全部网页会话", "将强制注销该手表在所有电脑/手机浏览器（含当前页面）上的网页登录状态，确认继续？", { danger: true, okText: "确认踢出" });
        if (!yes) return;
        const r = await V2.api("/api/v1/watch/sessions/revoke", { method: "POST" });
        if (r.ok) {
          await V2.logoutWatch(V2.state.activeToken);
          await V2.refreshSession();
          V2.toast("已踢出全部网页会话，当前页已安全退出");
          renderSettings(stage);
        } else {
          V2.toast((r.data && r.data.error) || "操作失败");
        }
      };

      // Switch / Rename (FIXED: use target watch's sessionToken & preserve activeToken!) / Real Logout Watch
      stage.querySelectorAll("[data-sw-tok]").forEach((b) => {
        b.onclick = async () => {
          V2.state.activeToken = b.dataset.swTok;
          V2.saveWatchesLocal();
          await V2.refreshSession();
          V2.toast("已切换当前手表");
          renderSettings(stage);
        };
      });
      stage.querySelectorAll("[data-ren-tok]").forEach((b) => {
        b.onclick = () => {
          const tok = b.dataset.renTok;
          const targetWatch = (V2.state.watches || []).find((w) => w && w.token === tok);
          V2.openSheet({
            title: "修改手表备注名",
            bodyHtml: `<div class="v2-field"><label class="v2-label">备注名称</label><input class="v2-input" id="v2-ren-in" value="${V2.esc(b.dataset.renCur || "")}" maxlength="24" /></div>`,
            footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-ren-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-ren-ok">保存</button>`,
            onMount: (sh) => {
              sh.querySelector("#v2-ren-no").onclick = V2.closeSheet;
              sh.querySelector("#v2-ren-ok").onclick = async () => {
                const alias = sh.querySelector("#v2-ren-in").value.trim();
                if (!alias) { V2.toast("备注不能为空"); return; }
                const hdrs = { "X-Watch-Token": tok };
                if (targetWatch && targetWatch.sessionToken) hdrs["X-Web-Session"] = targetWatch.sessionToken;
                const r = await V2.api("/api/v1/watch/rename", { method: "POST", headers: hdrs, body: JSON.stringify({ token: tok, alias }) });
                V2.closeSheet();
                if (r.ok) {
                  if (targetWatch) targetWatch.alias = alias;
                  V2.saveWatchesLocal();
                  V2.toast("备注已更新");
                  renderSettings(stage);
                } else {
                  V2.toast((r.data && r.data.error) || "修改失败");
                }
              };
            }
          });
        };
      });
      stage.querySelectorAll("[data-rm-tok]").forEach((b) => {
        b.onclick = async () => {
          const yes = await V2.confirm("退出此手表账号", "确认退出并注销当前网页端与该手表的会话吗？", { danger: true, okText: "退出登录" });
          if (!yes) return;
          await V2.logoutWatch(b.dataset.rmTok);
          await V2.refreshSession();
          V2.toast("已安全退出手表会话");
          renderSettings(stage);
        };
      });
    }

    // Full 8-Column Compatibility Matrix + Guides (100% V1 Parity!)
    stage.querySelector("#v2-set-guide").onclick = async () => {
      const { data } = await V2.api("/api/v1/compat-guide");
      const guides = (data && Array.isArray(data.guides)) ? data.guides : [];
      const models = (data && Array.isArray(data.models)) ? data.models : [];
      const cell = (v) => v === true ? `<span style="color:var(--ok);font-weight:700;">支持</span>` : (v === "safe" ? `<span style="color:var(--ok);">安全</span>` : (v === "warn" ? `<span style="color:#D97706;">注意</span>` : `<span style="color:var(--ink-tertiary);">不支持</span>`));
      V2.openSheet({
        title: "机型兼容矩阵与使用指南",
        wide: true,
        bodyHtml: `
          ${data && data.summary ? `<div style="font-size:13px;color:var(--ink-secondary);margin-bottom:12px;line-height:1.6;">${V2.esc(data.summary)}</div>` : ""}
          ${models.length ? `
            <div style="overflow-x:auto;margin-bottom:16px;border:1px solid var(--border);border-radius:var(--r-md);">
              <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center;">
                <thead>
                  <tr style="background:var(--bg-subtle);color:var(--ink-secondary);">
                    <th style="padding:8px;text-align:left;">机型 / 固件</th>
                    <th style="padding:8px;">表盘</th><th style="padding:8px;">动图</th><th style="padding:8px;">图标</th>
                    <th style="padding:8px;">字体</th><th style="padding:8px;">内置</th><th style="padding:8px;">整套</th><th style="padding:8px;">相册</th>
                  </tr>
                </thead>
                <tbody>
                  ${models.map((m) => `
                    <tr style="border-top:1px solid var(--divider);">
                      <td style="padding:8px;text-align:left;"><b>${V2.esc(m.model || m.name || "")}</b><div style="font-size:11px;color:var(--ink-tertiary);">${V2.esc(m.firmware || "")}</div></td>
                      <td style="padding:6px;">${cell(m.dial)}</td>
                      <td style="padding:6px;">${cell(m.gifDial)}</td>
                      <td style="padding:6px;">${cell(m.icon)}</td>
                      <td style="padding:6px;">${cell(m.font)}</td>
                      <td style="padding:6px;">${cell(m.themeBuiltIn)}</td>
                      <td style="padding:6px;">${cell(m.themeCombo)}</td>
                      <td style="padding:6px;">${cell(m.album)}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:16px;font-size:12.5px;color:var(--ink-secondary);">
              ${models.filter((m) => m.notes).map((m) => `<div><b>${V2.esc(m.model)}</b>：${V2.esc(m.notes)}</div>`).join("")}
            </div>
          ` : ""}
          ${guides.length ? guides.map((g) => `<div style="margin-bottom:14px;"><div style="font-weight:700;margin-bottom:4px;">${V2.esc(g.title || "")}</div><div style="font-size:13.5px;color:var(--ink-secondary);line-height:1.65;white-space:pre-wrap;">${V2.esc(g.body || g.desc || (Array.isArray(g.steps) ? g.steps.join("\n") : ""))}</div></div>`).join("") : `<div style="font-size:14px;line-height:1.7;color:var(--ink-secondary);">1. 在手表上打开 Tovi Play，扫码或获取 8 位绑定令牌登录；<br/>2. 大体积 RPK（&gt;1MB）推荐使用手表端「方式 4 · 云端分片直写」。</div>`}
        `
      });
    };

    // Full PRC Legal & Compliance Center (All 10 Official Documents)
    stage.querySelector("#v2-set-legal").onclick = () => {
      V2.navigate("#/legal");
    };

    stage.querySelector("#v2-set-about").onclick = () => {
      V2.openSheet({
        title: "关于 Tovi Play",
        wide: true,
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:14px;">
            <div style="display:flex;align-items:center;gap:14px;">
              <img src="/assets/logo_128.png" style="width:52px;height:52px;border-radius:14px;box-shadow:var(--shadow-xs);" alt="Tovi Play" />
              <div>
                <div style="font-size:17px;font-weight:800;">Tovi Play</div>
                <div style="font-size:13px;color:var(--ink-secondary);">面向智能手表的独立 RPK 应用、表盘、全局字体与主题商店</div>
              </div>
            </div>
            <div style="padding:14px;border-radius:var(--r-md);background:var(--bg-subtle);font-size:13.5px;line-height:1.7;">
              <div><b>官方交流 QQ 群：</b>1141576689 / 133474092</div>
              <div><b>GitHub 开源地址：</b><a href="https://github.com/Yonyuan123/Tovi-Play" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600;">https://github.com/Yonyuan123/Tovi-Play</a>（GNU AGPL-3.0）</div>
              <div><b>未成年人保护与合规依据：</b>全面遵循《网络安全法》《个人信息保护法》《未成年人网络保护条例》等现行法律法规，严格执行内容审核与违规申诉复核机制。</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <a href="/rpk/latest.rpk" target="_blank" rel="noopener" class="v2-btn v2-btn-primary v2-btn-sm">${V2.icon("download", 16)}<span>下载最新手表客户端 (.rpk)</span></a>
              <a href="https://github.com/Yonyuan123/Tovi-Play" target="_blank" rel="noopener" class="v2-btn v2-btn-outline v2-btn-sm">${V2.icon("external", 15)}<span>访问 GitHub 仓库</span></a>
              <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-ab-cp">${V2.icon("copy", 15)}<span>复制 RPK 直链</span></button>
              <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-ab-terms">《用户服务协议》</button>
              <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-ab-privacy">《隐私与未成年人保护政策》</button>
              <button type="button" class="v2-btn v2-btn-outline v2-btn-sm" id="v2-ab-legal">全部 10 份法律协议</button>
            </div>
          </div>
        `,
        onMount: (sh) => {
          sh.querySelector("#v2-ab-cp").onclick = () => V2.copyText(`${window.location.origin}/rpk/latest.rpk`, "已复制手表端直链");
          sh.querySelector("#v2-ab-terms").onclick = () => V2.openLegal("terms");
          sh.querySelector("#v2-ab-privacy").onclick = () => V2.openLegal("privacy");
          sh.querySelector("#v2-ab-legal").onclick = () => { V2.closeSheet(); V2.navigate("#/legal"); };
        }
      });
    };

    stage.querySelector("#v2-set-donate").onclick = () => {
      V2.openSheet({
        title: "自愿赞赏支持 Tovi Play",
        bodyHtml: `
          <div style="text-align:center;">
            <p style="font-size:13.5px;color:var(--ink-secondary);margin:0 0 14px;">纯粹自愿、无商业回馈，感谢支持 Tovi Play 服务器与中继节点运维！</p>
            <img src="/assets/donate_qr.png" style="width:220px;margin:0 auto 14px;border-radius:var(--r-md);box-shadow:var(--shadow-card);" alt="赞赏码" />
            <div><button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-don-leg">${V2.icon("shield", 15)}<span>阅读《自愿赞赏与公益运维说明》全文</span></button></div>
          </div>
        `,
        onMount: (sh) => {
          const b = sh.querySelector("#v2-don-leg");
          if (b) b.onclick = () => V2.openLegal("donate");
        }
      });
    };
  }

  // ==================== 9. HEADFRAME PICKER (Live Golden-Ratio Preview over User's Own Avatar!) ====================
  async function openHeadframeSheet() {
    const { data } = await V2.api("/api/v1/headframes");
    const list = (data && (data.headframes || data.items)) || [];
    const curP = V2.state.profile || {};
    V2.openSheet({
      title: "选择全站个人头像框",
      bodyHtml: list.length
        ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:12px;">${list.map((h) => `<button type="button" class="v2-card" data-hf-id="${V2.esc(h.id)}" style="padding:14px 10px 10px;margin:0;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;">${V2.renderAvatar({ url: curP.avatarUrl || "", fallback: curP.avatarUrlFallback || "", headframeUrl: h.frameUrl || h.thumbUrl || "", size: 50 })}<div style="font-size:12px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(h.name || "头像框")}</div></button>`).join("")}</div>`
        : `<div class="v2-empty">暂无可选头像框</div>`,
      footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-hf-off">关闭头像框</button><button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-hf-def">恢复官方默认</button>`,
      onMount: (sh) => {
        sh.querySelectorAll("[data-hf-id]").forEach((b) => {
          b.onclick = async () => {
            const r = await V2.api("/api/v1/profile/headframe", { method: "POST", body: JSON.stringify({ itemId: b.dataset.hfId }) });
            V2.closeSheet();
            V2.toast(r.ok ? "头像框已生效！" : ((r.data && r.data.error) || "设置失败"));
            if (r.ok) V2.refreshSession();
          };
        });
        sh.querySelector("#v2-hf-off").onclick = async () => {
          const r = await V2.api("/api/v1/profile/headframe", { method: "POST", body: JSON.stringify({ clear: true, mode: "off" }) });
          V2.closeSheet();
          V2.toast(r.ok ? "已关闭头像框" : "操作失败");
          if (r.ok) V2.refreshSession();
        };
        sh.querySelector("#v2-hf-def").onclick = async () => {
          const r = await V2.api("/api/v1/profile/headframe", { method: "POST", body: JSON.stringify({ mode: "official" }) });
          V2.closeSheet();
          V2.toast(r.ok ? "已恢复官方默认头像框" : "操作失败");
          if (r.ok) V2.refreshSession();
        };
      }
    });
  }

  // ==================== 10. DEVELOPER CERTIFICATION & SUB-ADMIN APPLICATION CENTER (#/apply) ====================
  async function renderApplyCenter(stage, seq) {
    V2.hideStickyBar();
    if (!V2.isAuthed()) {
      stage.innerHTML = `<div class="v2-card v2-empty"><div class="v2-empty-title">请先绑定手表账号</div><div>提交开发者身份认证或子管理员招募申请需要绑定手表账号</div><button type="button" class="v2-btn v2-btn-primary" id="v2-ap-login">绑定 / 登录手表</button></div>`;
      stage.querySelector("#v2-ap-login").onclick = openLoginSheet;
      return;
    }

    let tab = "dev";
    let tier = "creator_l4";
    const TIERS = [
      { id: "creator_l4", cls: "purple", ic: "badge_creator", color: "#7C3AED", name: "优质创作者认证", tag: "紫标", desc: "面向所有原创内容创作者（原创 RPK 小工具、表盘、图标、壁纸、字体及教程），重点核验原创性与实用质量。" },
      { id: "dev_l3", cls: "green", ic: "badge_dev", color: "#059669", name: "认证开发者", tag: "绿标", desc: "面向具备实际开发能力的程序与技术开发者（RPK 快应用开发、配套脚本工具、固件研究与主题工程化）。" },
      { id: "core_l2", cls: "blue", ic: "badge_core", color: "#2563EB", name: "核心认证", tag: "蓝标", desc: "面向长期深度参与 Tovi Play 全生态建设、双频道优质供稿、多机型真机排错与社区维护的核心成员。" },
      { id: "official_l1", cls: "gold", ic: "badge_official", color: "#D97706", name: "官方认证", tag: "金标 · 极严 · 仅超管", desc: "最高等级官方身份认证，面向官方团队、知名开源手表项目维护者或合作工作室，仅超级管理员有权审批。" }
    ];

    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:14px;flex-wrap:wrap;">
        <div>
          <h1 class="v2-sec-title" style="font-size:24px;">认证与招募中心</h1>
          <p class="v2-sec-sub">申请平台四级身份认证徽章、社区子管理员席位及查询审批进度</p>
        </div>
        <div class="v2-seg">
          <button type="button" class="v2-seg-btn active" data-aptab="dev">身份认证</button>
          <button type="button" class="v2-seg-btn" data-aptab="admin">子管理招募</button>
          <button type="button" class="v2-seg-btn" data-aptab="mine">我的申请</button>
        </div>
      </div>
      <div id="v2-apply-pane"></div>
    `;

    const pane = stage.querySelector("#v2-apply-pane");

    async function draw() {
      stage.querySelectorAll("[data-aptab]").forEach((b) => b.classList.toggle("active", b.dataset.aptab === tab));
      if (tab === "dev") {
        const curTier = TIERS.find((t) => t.id === tier) || TIERS[0];
        let formFields = "";
        if (tier === "creator_l4") {
          formFields = `
            <div class="v2-field"><label class="v2-label">代表作品 ID（多个用逗号分隔）</label><input class="v2-input" id="v2-af-works" placeholder="例如：rpk_xxx, th_xxx" /></div>
            <div class="v2-field"><label class="v2-label">擅长创作方向</label><input class="v2-input" id="v2-af-spec" placeholder="表盘 / 字体 / 图标 / RPK 工具" /></div>
            <div class="v2-field"><label class="v2-label">原创性声明与创作过程</label><textarea class="v2-textarea" id="v2-af-orig" placeholder="说明作品原创过程、使用工具及素材来源…"></textarea></div>
            <div class="v2-field"><label class="v2-label">作品集亮点（选填）</label><input class="v2-input" id="v2-af-hl" /></div>
            <div class="v2-field"><label class="v2-label">联系邮箱 / QQ</label><input class="v2-input" id="v2-af-email" /></div>
          `;
        } else if (tier === "dev_l3") {
          formFields = `
            <div class="v2-field"><label class="v2-label">技术栈与开发经验</label><input class="v2-input" id="v2-af-stack" placeholder="JS / 快应用 / Python / 固件研究" /></div>
            <div class="v2-field"><label class="v2-label">代表代码仓库或已上架作品链接</label><input class="v2-input" id="v2-af-links" placeholder="https://github.com/... 或作品 ID" /></div>
            <div class="v2-field"><label class="v2-label">技术贡献说明</label><textarea class="v2-textarea" id="v2-af-contrib" placeholder="介绍你开发的 RPK 应用、组件或开源工具…"></textarea></div>
            <div class="v2-field"><label class="v2-label">联系邮箱 / QQ</label><input class="v2-input" id="v2-af-email" /></div>
            ${V2.ui.checkboxHtml({ id: "v2-af-pledge", label: "我承诺遵守 Tovi Play 开发者安全规范，不植入恶意破坏代码", checked: true, row: true })}
          `;
        } else if (tier === "core_l2") {
          formFields = `
            <div class="v2-field"><label class="v2-label">核心贡献类别</label><input class="v2-input" id="v2-af-ktype" placeholder="双频道供稿 / 多机型实测排错 / 开源维护" /></div>
            <div class="v2-field"><label class="v2-label">贡献证明摘要</label><textarea class="v2-textarea" id="v2-af-kevid" placeholder="列举你在社区的具体贡献与代表成果…"></textarea></div>
            <div class="v2-field"><label class="v2-label">历史记录 / 推荐人（选填）</label><input class="v2-input" id="v2-af-kref" /></div>
            <div class="v2-field"><label class="v2-label">详细自述</label><textarea class="v2-textarea" id="v2-af-kstmt"></textarea></div>
            <div class="v2-field"><label class="v2-label">联系邮箱 / QQ</label><input class="v2-input" id="v2-af-email" /></div>
          `;
        } else {
          formFields = `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;">
              <div class="v2-field"><label class="v2-label">主体类型</label><input class="v2-input" id="v2-af-otype" placeholder="开源项目团队 / 工作室 / 官方维护者" /></div>
              <div class="v2-field"><label class="v2-label">组织 / 项目名称</label><input class="v2-input" id="v2-af-oname" /></div>
              <div class="v2-field"><label class="v2-label">负责人称呼</label><input class="v2-input" id="v2-af-oleader" /></div>
            </div>
            <div class="v2-field"><label class="v2-label">公开背书链接（GitHub / 官网 / 社区主页）</label><input class="v2-input" id="v2-af-olinks" /></div>
            <div class="v2-field"><label class="v2-label">代表作品与维护项目</label><input class="v2-input" id="v2-af-oworks" /></div>
            <div class="v2-field"><label class="v2-label">主体权属核验方式</label><input class="v2-input" id="v2-af-overify" placeholder="如仓库 README 公告或官方账号私信核验" /></div>
            <div class="v2-field"><label class="v2-label">安全应急响应说明</label><input class="v2-input" id="v2-af-osec" /></div>
            <div class="v2-field"><label class="v2-label">详细申请陈述</label><textarea class="v2-textarea" id="v2-af-ostmt"></textarea></div>
            <div class="v2-field"><label class="v2-label">联系邮箱 / QQ</label><input class="v2-input" id="v2-af-email" /></div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${V2.ui.checkboxHtml({ id: "v2-af-p1", label: "承诺提交主体材料与原创授权真实有效", checked: true, row: true })}
              ${V2.ui.checkboxHtml({ id: "v2-af-p2", label: "同意接受平台持续安全抽检与复核", checked: true, row: true })}
              ${V2.ui.checkboxHtml({ id: "v2-af-p3", label: "已开启强密码 / 2FA 保障官方认证账号安全", checked: true, row: true })}
            </div>
          `;
        }
        pane.innerHTML = `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:12px;margin-bottom:18px;">
            ${TIERS.map((t) => `
              <button type="button" class="v2-card" data-atier="${t.id}" style="margin:0;text-align:left;padding:16px;${tier === t.id ? "box-shadow:0 0 0 2px var(--accent), var(--shadow-card);" : ""}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                  <span style="display:inline-flex;align-items:center;gap:7px;min-width:0;">
                    <span class="v2-vb-ic" style="width:20px;height:20px;color:${t.color};">${V2.ICONS[t.ic]}</span>
                    <b style="font-size:14.5px;">${t.name}</b>
                  </span>
                  <span class="v2-vbadge ${t.cls}">${t.tag}</span>
                </div>
                <div style="font-size:12.5px;color:var(--ink-secondary);line-height:1.58;">${t.desc}</div>
              </button>
            `).join("")}
          </div>
          <div class="v2-card">
            <div class="v2-card-h">
              <span style="display:inline-flex;align-items:center;gap:8px;">
                <span class="v2-vb-ic" style="width:20px;height:20px;color:${curTier.color};">${V2.ICONS[curTier.ic]}</span>
                <span>申请：${curTier.name}</span>
              </span>
              <span class="v2-vbadge ${curTier.cls}"><span class="v2-vb-ic">${V2.ICONS[curTier.ic]}</span><span>${curTier.tag}</span></span>
            </div>
            <div style="display:flex;flex-direction:column;gap:12px;">
              ${formFields}
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px;padding-top:12px;border-top:1px solid var(--divider);">
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-af-leg-dev">${V2.icon("shield", 15)}<span>《认证开发者安全与原创合规承诺书》全文</span></button>
                  <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-af-leg-cr">《创作者激励与版权规范》</button>
                </div>
                <button type="button" class="v2-btn v2-btn-primary" id="v2-af-dev-sub">提交认证申请</button>
              </div>
            </div>
          </div>
        `;
        V2.ui.mountAll(pane);
        const legDev = pane.querySelector("#v2-af-leg-dev");
        if (legDev) legDev.onclick = () => V2.openLegal("dev_pledge", {
          onAgree: () => {
            const c = pane.querySelector("#v2-af-pledge");
            if (c) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); }
            V2.toast("已确认阅读《认证开发者安全规范与原创合规承诺书》");
          }
        });
        const legCr = pane.querySelector("#v2-af-leg-cr");
        if (legCr) legCr.onclick = () => V2.openLegal("creator");
        pane.querySelectorAll("[data-atier]").forEach((b) => { b.onclick = () => { tier = b.dataset.atier; draw(); }; });
        pane.querySelector("#v2-af-dev-sub").onclick = async () => {
          const payload = { kind: "developer_badge", badgeType: tier };
          const gv = (id) => { const el = pane.querySelector(id); return el ? el.value.trim() : ""; };
          payload.contactEmail = gv("#v2-af-email");
          if (tier === "creator_l4") {
            payload.workIds = gv("#v2-af-works");
            payload.specialty = gv("#v2-af-spec");
            payload.originalityStatement = gv("#v2-af-orig");
            payload.portfolioHighlight = gv("#v2-af-hl");
          } else if (tier === "dev_l3") {
            payload.techStack = gv("#v2-af-stack");
            payload.repoOrWorkLinks = gv("#v2-af-links");
            payload.technicalContribution = gv("#v2-af-contrib");
            payload.securityPledge = Boolean(pane.querySelector("#v2-af-pledge") && pane.querySelector("#v2-af-pledge").checked);
          } else if (tier === "core_l2") {
            payload.contributionType = gv("#v2-af-ktype");
            payload.evidenceSummary = gv("#v2-af-kevid");
            payload.referenceOrHistory = gv("#v2-af-kref");
            payload.detailedStatement = gv("#v2-af-kstmt");
          } else {
            payload.orgType = gv("#v2-af-otype");
            payload.orgName = gv("#v2-af-oname");
            payload.leaderName = gv("#v2-af-oleader");
            payload.publicProofLinks = gv("#v2-af-olinks");
            payload.representativeWorks = gv("#v2-af-oworks");
            payload.ownershipVerification = gv("#v2-af-overify");
            payload.securityResponsePlan = gv("#v2-af-osec");
            payload.detailedStatement = gv("#v2-af-ostmt");
            payload.pledgeOriginal = Boolean(pane.querySelector("#v2-af-p1") && pane.querySelector("#v2-af-p1").checked);
            payload.pledgeAudit = Boolean(pane.querySelector("#v2-af-p2") && pane.querySelector("#v2-af-p2").checked);
            payload.pledgeAccountSecurity = Boolean(pane.querySelector("#v2-af-p3") && pane.querySelector("#v2-af-p3").checked);
          }
          const r = await V2.api("/api/v1/applications/submit", { method: "POST", body: JSON.stringify(payload) });
          V2.toast(r.ok ? ((r.data && r.data.message) || "认证申请已提交！") : ((r.data && r.data.error) || "提交失败，请检查必填项"));
          if (r.ok) { tab = "mine"; draw(); }
        };
      } else if (tab === "admin") {
        pane.innerHTML = `
          <div class="v2-card">
            <div class="v2-card-h"><span>后台子管理员志愿者招募</span></div>
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;">
                <div class="v2-field"><label class="v2-label">期望管理员称呼</label><input class="v2-input" id="v2-aa-name" maxlength="24" /></div>
                <div class="v2-field"><label class="v2-label">联系 QQ 邮箱</label><input class="v2-input" id="v2-aa-email" placeholder="123456@qq.com" /></div>
              </div>
              <div class="v2-field"><label class="v2-label">日常可在线协助审核时段</label><input class="v2-input" id="v2-aa-sched" placeholder="例如：工作日每晚 19:00-22:00 及周末" /></div>
              <div class="v2-field"><label class="v2-label">社区治理 / 审核 / 技术经验</label><textarea class="v2-textarea" id="v2-aa-exp"></textarea></div>
              <div class="v2-field"><label class="v2-label">情景题：若发现搬运包或争议举报，你将如何公正核查与处理？</label><textarea class="v2-textarea" id="v2-aa-scen"></textarea></div>
              ${V2.ui.checkboxHtml({ id: "v2-aa-pledge", label: "我已阅读并承诺遵守《后台管理员安全、保密与权责合规协议》", checked: true, row: true })}
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-aa-leg-adm">${V2.icon("shield", 15)}<span>阅读《后台管理员安全、保密与权责合规协议》全文</span></button>
                <button type="button" class="v2-btn v2-btn-primary" id="v2-aa-sub">提交子管理员申请</button>
              </div>
            </div>
          </div>
        `;
        V2.ui.mountAll(pane);
        const legAdm = pane.querySelector("#v2-aa-leg-adm");
        if (legAdm) legAdm.onclick = () => V2.openLegal("sub_admin", {
          onAgree: () => {
            const c = pane.querySelector("#v2-aa-pledge");
            if (c) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); }
            V2.toast("已确认阅读《后台管理员安全、保密与权责合规协议》");
          }
        });
        pane.querySelector("#v2-aa-sub").onclick = async () => {
          const payload = {
            kind: "sub_admin",
            desiredAdminName: pane.querySelector("#v2-aa-name").value.trim(),
            qqEmail: pane.querySelector("#v2-aa-email").value.trim(),
            onlineSchedule: pane.querySelector("#v2-aa-sched").value.trim(),
            experience: pane.querySelector("#v2-aa-exp").value.trim(),
            scenarioAnswer: pane.querySelector("#v2-aa-scen").value.trim(),
            securityPledge: Boolean(pane.querySelector("#v2-aa-pledge").checked)
          };
          const r = await V2.api("/api/v1/applications/submit", { method: "POST", body: JSON.stringify(payload) });
          V2.toast(r.ok ? "子管理员申请已提交！" : ((r.data && r.data.error) || "提交失败，请检查必填项"));
          if (r.ok) { tab = "mine"; draw(); }
        };
      } else {
        pane.innerHTML = `<div class="v2-skel" style="height:140px;"></div>`;
        const r = await V2.api("/api/v1/applications/mine");
        if (seq && !V2.isRouteActive(seq)) return;
        const arr = (r.data && Array.isArray(r.data.applications)) ? r.data.applications : [];
        const stCls = { pending: "gold", approved: "green", rejected: "purple" };
        const stLbl = { pending: "待审核", approved: "已通过", rejected: "已驳回" };
        pane.innerHTML = arr.length ? arr.map((a) => {
          const tObj = TIERS.find((t) => t.id === a.badgeType);
          const emblemHtml = tObj ? `<span class="v2-vb-ic" style="width:17px;height:17px;color:${tObj.color};">${V2.ICONS[tObj.ic]}</span>` : "";
          return `
          <div class="v2-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
              <b style="display:inline-flex;align-items:center;gap:6px;">${emblemHtml}<span>${V2.esc(a.kind === "sub_admin" ? "后台子管理员招募" : `开发者认证 · ${a.badgeName || a.badgeType}`)}</span></b>
              <span class="v2-vbadge ${stCls[a.status] || "blue"}">${V2.esc(stLbl[a.status] || a.status)}</span>
            </div>
            <div style="font-size:12.5px;color:var(--ink-secondary);">申请单号：${V2.esc(a.id)} · 提交时间：${V2.esc(a.createdAtText || "")}</div>
            ${a.reviewNote ? `<div style="margin-top:8px;padding:10px 12px;border-radius:var(--r-sm);background:var(--bg-subtle);font-size:13px;">审批备注：${V2.esc(a.reviewNote)}</div>` : ""}
          </div>
        `;
        }).join("") : `<div class="v2-card v2-empty"><div class="v2-empty-title">暂无申请记录</div></div>`;
      }
    }

    stage.querySelectorAll("[data-aptab]").forEach((b) => { b.onclick = () => { tab = b.dataset.aptab; draw(); }; });
    draw();
  }

  // ==================== 11. FULL PRC LEGAL & COMPLIANCE CENTER (#/legal & #/legal/:docId) ====================
  async function renderLegalCenter(stage, initDocId, seq) {
    V2.hideStickyBar();
    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:14px;flex-wrap:wrap;">
        <div>
          <h1 class="v2-sec-title" style="font-size:24px;">Tovi Play 法律与合规中心</h1>
          <p class="v2-sec-sub">完整收录平台全部 10 份现行官方协议、隐私政策、合规管理办法与免责声明</p>
        </div>
        <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-leg-back">${V2.icon("chev_left", 16)}<span>返回</span></button>
      </div>
      <div class="v2-card"><div class="v2-skel" style="height:240px;"></div></div>
    `;
    const backBtn = stage.querySelector("#v2-leg-back");
    if (backBtn) backBtn.onclick = () => V2.goBack();

    const data = await V2.fetchLegalAll();
    if (seq && !V2.isRouteActive(seq)) return;
    const docs = (data && data.documents) || [];
    if (!docs.length) {
      stage.innerHTML = `<div class="v2-card v2-empty"><div class="v2-empty-title">法律文件加载失败</div><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" onclick="location.reload()">刷新重试</button></div>`;
      return;
    }

    let curId = (initDocId && docs.some((d) => d.id === initDocId)) ? initDocId : docs[0].id;

    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:16px;flex-wrap:wrap;">
        <div>
          <h1 class="v2-sec-title" style="font-size:24px;">Tovi Play 法律与合规中心</h1>
          <p class="v2-sec-sub">共 ${docs.length} 份官方完整法律文件 · 版本 v${V2.esc(data.version || "5.2.0")} · 更新日期 ${V2.esc(data.updatedAt || "2026-12-25")}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-leg-copy">${V2.icon("copy", 15)}<span>复制当前条款链接</span></button>
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-leg-back2">${V2.icon("chev_left", 16)}<span>返回</span></button>
        </div>
      </div>

      <div class="v2-legal-shell">
        <nav class="v2-legal-nav" aria-label="法律条款目录">
          ${docs.map((d, i) => `
            <button type="button" class="v2-legal-tab ${d.id === curId ? "active" : ""}" data-ldoc="${V2.esc(d.id)}">
              <span class="tabular" style="font-size:11.5px;opacity:0.65;margin-right:6px;">${i + 1 < 10 ? "0" + (i + 1) : String(i + 1)}</span>
              <span>${V2.esc(d.shortTitle || d.title)}</span>
            </button>
          `).join("")}
        </nav>
        <article class="v2-card" id="v2-leg-article" style="margin:0;padding:22px 24px;"></article>
      </div>
    `;

    const art = stage.querySelector("#v2-leg-article");
    function drawDoc() {
      const doc = docs.find((d) => d.id === curId) || docs[0];
      stage.querySelectorAll("[data-ldoc]").forEach((b) => b.classList.toggle("active", b.dataset.ldoc === curId));
      art.innerHTML = V2.renderLegalDocBodyHtml(doc, data);
    }

    stage.querySelectorAll("[data-ldoc]").forEach((b) => {
      b.onclick = () => {
        curId = b.dataset.ldoc;
        drawDoc();
        try { window.history.replaceState(null, "", `#/legal/${encodeURIComponent(curId)}`); } catch (_) {}
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
    });
    stage.querySelector("#v2-leg-copy").onclick = () => {
      const url = `${window.location.origin}/v2#/legal/${encodeURIComponent(curId)}`;
      V2.copyText(url, "已复制该法律条款直链");
    };
    stage.querySelector("#v2-leg-back2").onclick = () => V2.goBack();
    drawDoc();
  }

  V2.social = {
    openLoginSheet,
    renderLoginPage,
    cleanupLoginResources,
    openMfaSheet,
    openAvatarDrawer,
    openAiDrawer,
    renderAuthorOrProfile,
    renderSuspendedView,
    renderPmPage,
    renderMessages,
    renderEventsCenter,
    renderCredits,
    renderSettings,
    renderApplyCenter,
    renderLegalCenter
  };
})();
