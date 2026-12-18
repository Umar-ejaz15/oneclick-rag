/** Base stylesheet. Every colour, radius and size comes from a --ocr-* variable */
export const baseCss = `
.ocr-root{font-family:var(--ocr-font,inherit);color:var(--ocr-text);font-size:var(--ocr-font-size,14.5px);line-height:1.55;-webkit-font-smoothing:antialiased;text-align:left}
:where(.ocr-root) *,:where(.ocr-root) *::before,:where(.ocr-root) *::after{box-sizing:border-box}
:where(.ocr-root) button{font:inherit;color:inherit;cursor:pointer;background:none;border:0;padding:0;margin:0}
:where(.ocr-root) button:disabled{cursor:not-allowed}
:where(.ocr-root) :focus-visible{outline:2px solid var(--ocr-primary);outline-offset:2px}
.ocr-floating{position:fixed;z-index:2147483000;bottom:var(--ocr-offset-y,20px);right:var(--ocr-offset-x,20px)}
.ocr-floating[data-position="bottom-left"]{right:auto;left:var(--ocr-offset-x,20px)}
.ocr-fullscreen{position:fixed;inset:0;z-index:2147483000}
.ocr-inline{position:relative;width:100%;height:100%;min-height:420px}

.ocr-launcher{display:flex;align-items:center;justify-content:center;gap:8px;width:var(--ocr-launcher-size,58px);height:var(--ocr-launcher-size,58px);background:var(--ocr-launcher-bg);color:var(--ocr-launcher-text);box-shadow:0 14px 34px -10px rgba(15,18,40,.55),0 3px 8px rgba(15,18,40,.18);transition:transform .2s cubic-bezier(.16,1,.3,1),box-shadow .2s}
.ocr-launcher[data-shape="circle"]{border-radius:999px}
.ocr-launcher[data-shape="squircle"]{border-radius:19px}
.ocr-launcher[data-shape="pill"]{border-radius:999px;width:auto;padding:0 22px 0 18px;font-weight:600;font-size:14.5px}
.ocr-launcher:hover{transform:translateY(-2px) scale(1.03)}
.ocr-launcher:active{transform:scale(.96)}
.ocr-launcher svg{width:24px;height:24px}

.ocr-panel{display:flex;flex-direction:column;overflow:hidden;background:var(--ocr-bg);border:var(--ocr-border-width,1px) solid var(--ocr-border);border-radius:var(--ocr-radius);box-shadow:var(--ocr-shadow);-webkit-backdrop-filter:blur(var(--ocr-blur)) saturate(1.4);backdrop-filter:blur(var(--ocr-blur)) saturate(1.4)}
.ocr-floating .ocr-panel{position:absolute;bottom:calc(var(--ocr-launcher-size,58px) + 16px);right:0;width:var(--ocr-width,400px);height:var(--ocr-height,640px);max-height:calc(100vh - 116px);max-width:calc(100vw - 32px);transform-origin:bottom right;animation:ocr-pop .26s cubic-bezier(.16,1,.3,1)}
.ocr-floating[data-position="bottom-left"] .ocr-panel{right:auto;left:0;transform-origin:bottom left}
.ocr-inline .ocr-panel,.ocr-fullscreen .ocr-panel{position:absolute;inset:0;width:100%;height:100%}
.ocr-fullscreen .ocr-panel{border-radius:0;border:0}
@keyframes ocr-pop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
@media (max-width:520px){.ocr-floating .ocr-panel{position:fixed;inset:0;width:100%;height:100%;max-height:none;max-width:none;border-radius:0;border:0}.ocr-floating[data-open="true"] .ocr-launcher{display:none}}

.ocr-header{display:flex;align-items:center;gap:12px;padding:14px 12px 14px 16px;background:var(--ocr-header-bg);color:var(--ocr-header-text);border-bottom:1px solid var(--ocr-border);flex-shrink:0}
.ocr-avatar{flex-shrink:0;display:grid;place-items:center;width:36px;height:36px;border-radius:calc(var(--ocr-radius) * .5);background:var(--ocr-primary);color:var(--ocr-primary-text);overflow:hidden}
.ocr-avatar img{width:100%;height:100%;object-fit:cover}
.ocr-avatar svg{width:19px;height:19px}
.ocr-avatar-sm{width:26px;height:26px;border-radius:8px}
.ocr-avatar-sm svg{width:14px;height:14px}
.ocr-header-text{flex:1;min-width:0}
.ocr-title{font-weight:650;font-size:15px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ocr-subtitle{display:flex;align-items:center;gap:6px;font-size:12px;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ocr-dot{width:7px;height:7px;border-radius:50%;background:#19C39A;box-shadow:0 0 0 3px rgba(25,195,154,.2);flex-shrink:0}
.ocr-icon-btn{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;opacity:.75;transition:background .15s,opacity .15s}
.ocr-icon-btn:hover{opacity:1;background:color-mix(in srgb,currentColor 10%,transparent)}
.ocr-icon-btn svg{width:18px;height:18px}

.ocr-messages{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:20px 16px 12px;display:flex;flex-direction:column;gap:20px;scrollbar-width:thin;scrollbar-color:var(--ocr-border) transparent}
.ocr-welcome{display:flex;flex-direction:column;gap:10px;padding:8px 2px 4px}
.ocr-welcome .ocr-avatar{width:46px;height:46px;margin-bottom:6px}
.ocr-welcome .ocr-avatar svg{width:24px;height:24px}
.ocr-welcome-title{font-size:21px;font-weight:700;letter-spacing:-.01em;line-height:1.2}
.ocr-welcome-msg{color:var(--ocr-muted);margin:0}
.ocr-suggestions{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.ocr-suggestion{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;text-align:left;padding:11px 14px;border-radius:calc(var(--ocr-radius) * .6);background:var(--ocr-surface);border:1px solid var(--ocr-border);font-size:14px;transition:border-color .15s,transform .15s}
.ocr-suggestion:hover{border-color:var(--ocr-primary);transform:translateX(2px)}
.ocr-suggestion svg{width:15px;height:15px;color:var(--ocr-primary);flex-shrink:0}

.ocr-row{display:flex;gap:10px;align-items:flex-start}
.ocr-row-user{justify-content:flex-end}
.ocr-bubble-user{max-width:84%;padding:10px 14px;background:var(--ocr-user-bubble);color:var(--ocr-user-text);border-radius:var(--ocr-bubble-radius);border-bottom-right-radius:6px;white-space:pre-wrap;word-wrap:break-word}
.ocr-assistant{flex:1;min-width:0}
.ocr-content{word-wrap:break-word}
.ocr-content>:first-child{margin-top:0}
.ocr-content>:last-child{margin-bottom:0}
.ocr-content p{margin:0 0 .7em}
.ocr-content ul,.ocr-content ol{margin:0 0 .7em;padding-left:1.3em}
.ocr-content ul{list-style:disc}
.ocr-content ol{list-style:decimal}
.ocr-content strong{font-weight:700}
.ocr-content em{font-style:italic}
.ocr-content li{margin:.2em 0}
.ocr-content h1,.ocr-content h2,.ocr-content h3,.ocr-content h4{font-size:1.04em;font-weight:700;margin:1em 0 .4em}
.ocr-content a{color:var(--ocr-primary);text-decoration:underline;text-underline-offset:2px}
.ocr-content code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.86em;background:var(--ocr-surface);border:1px solid var(--ocr-border);padding:.1em .35em;border-radius:6px}
.ocr-content pre{margin:0 0 .8em;padding:12px 14px;background:#12141F;color:#E7E9F3;border-radius:12px;overflow-x:auto;font-size:12.5px;line-height:1.5}
.ocr-content pre code{background:none;border:0;padding:0;color:inherit;font-size:inherit}
.ocr-content blockquote{margin:0 0 .7em;padding-left:12px;border-left:3px solid var(--ocr-border);color:var(--ocr-muted)}
.ocr-content table{border-collapse:collapse;margin:0 0 .8em;font-size:.92em;display:block;overflow-x:auto}
.ocr-content th,.ocr-content td{border:1px solid var(--ocr-border);padding:5px 9px;text-align:left}
.ocr-caret{display:inline-block;width:7px;height:1.05em;margin-left:2px;vertical-align:-2px;background:var(--ocr-primary);border-radius:2px;animation:ocr-blink 1s steps(2) infinite}
@keyframes ocr-blink{50%{opacity:0}}
.ocr-cite{display:inline-flex;align-items:center;justify-content:center;min-width:17px;height:17px;padding:0 4px;margin:0 1px;vertical-align:2px;border-radius:5px;font-size:10.5px;font-weight:700;line-height:1;background:color-mix(in srgb,var(--ocr-primary) 14%,transparent);color:var(--ocr-primary);transition:background .15s}
.ocr-cite:hover,.ocr-cite[data-active="true"]{background:var(--ocr-primary);color:var(--ocr-primary-text)}

.ocr-searching{display:flex;align-items:center;gap:8px;color:var(--ocr-muted);font-size:13.5px}
.ocr-searching span{animation:ocr-breathe 1.6s ease-in-out infinite}
@keyframes ocr-breathe{50%{opacity:.55}}
.ocr-spinner{width:14px;height:14px;border-radius:50%;border:2px solid var(--ocr-border);border-top-color:var(--ocr-primary);animation:ocr-spin .8s linear infinite}
@keyframes ocr-spin{to{transform:rotate(360deg)}}

.ocr-sources{margin-top:12px}
.ocr-sources-head{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--ocr-muted);margin-bottom:7px}
.ocr-strategy{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;border:1px solid var(--ocr-border);font-size:11px;color:var(--ocr-muted)}
.ocr-strategy svg{width:11px;height:11px}
.ocr-chips{display:flex;flex-wrap:wrap;gap:6px}
.ocr-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:4px 10px 4px 4px;border-radius:999px;background:var(--ocr-surface);border:1px solid var(--ocr-border);font-size:12px;transition:border-color .15s}
.ocr-chip:hover,.ocr-chip[data-active="true"]{border-color:var(--ocr-primary)}
.ocr-chip-n{display:grid;place-items:center;min-width:19px;height:19px;border-radius:999px;background:var(--ocr-bg);font-weight:700;font-size:10.5px;color:var(--ocr-primary)}
.ocr-chip-t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:190px}
.ocr-preview{margin-top:8px;padding:12px 14px;border-radius:calc(var(--ocr-radius) * .55);background:var(--ocr-surface);border:1px solid var(--ocr-border);font-size:13px;animation:ocr-fade .18s ease}
@keyframes ocr-fade{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}
.ocr-preview-title{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:650;margin-bottom:2px}
.ocr-preview-title a{display:inline-flex;color:var(--ocr-primary)}
.ocr-preview-title svg{width:14px;height:14px}
.ocr-preview-section{font-size:11.5px;color:var(--ocr-muted);margin-bottom:6px}
.ocr-preview-text{color:var(--ocr-text);opacity:.92;line-height:1.6;max-height:180px;overflow-y:auto}
.ocr-mark{background:linear-gradient(100deg,transparent 0.6%,var(--ocr-highlight) 2%,var(--ocr-highlight) 97.5%,transparent 99%);padding:.05em .12em;margin:0 -.06em;border-radius:.25em;-webkit-box-decoration-break:clone;box-decoration-break:clone;color:inherit}

.ocr-actions{display:flex;gap:2px;margin-top:8px;color:var(--ocr-muted)}
.ocr-action{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;transition:background .15s,color .15s}
.ocr-action:hover{background:var(--ocr-surface);color:var(--ocr-text)}
.ocr-action[data-active="true"]{color:var(--ocr-primary)}
.ocr-action svg{width:15px;height:15px}
.ocr-notice{align-self:center;max-width:90%;padding:6px 12px;border-radius:999px;background:var(--ocr-surface);border:1px solid var(--ocr-border);font-size:12px;color:var(--ocr-muted);text-align:center}
.ocr-error{margin:0 16px 8px;padding:9px 12px;border-radius:10px;background:#FDECEC;color:#A12828;font-size:12.5px;border:1px solid #F6CACA}

.ocr-composer{padding:10px 12px 12px;flex-shrink:0}
.ocr-input-wrap{display:flex;align-items:flex-end;gap:6px;padding:6px 6px 6px 8px;background:var(--ocr-surface);border:1px solid var(--ocr-border);border-radius:calc(var(--ocr-radius) * .7);transition:border-color .15s,box-shadow .15s}
.ocr-input-wrap:focus-within{border-color:var(--ocr-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--ocr-primary) 16%,transparent)}
.ocr-input{flex:1;min-height:36px;max-height:140px;padding:8px 4px;border:0;outline:0;background:transparent;color:var(--ocr-text);font:inherit;font-size:var(--ocr-font-size,14.5px);line-height:1.4;resize:none}
.ocr-input::placeholder{color:var(--ocr-muted);opacity:.85}
.ocr-input:focus-visible{outline:none}
.ocr-send{display:grid;place-items:center;flex-shrink:0;width:36px;height:36px;border-radius:calc(var(--ocr-radius) * .45);background:var(--ocr-primary);color:var(--ocr-primary-text);transition:opacity .15s,transform .15s}
.ocr-send:not(:disabled):hover{transform:translateY(-1px)}
.ocr-send:disabled{opacity:.35}
.ocr-send svg{width:17px;height:17px}
.ocr-attach{display:grid;place-items:center;flex-shrink:0;width:36px;height:36px;border-radius:10px;color:var(--ocr-muted)}
.ocr-attach:hover{color:var(--ocr-text);background:color-mix(in srgb,var(--ocr-text) 7%,transparent)}
.ocr-attach svg{width:18px;height:18px}
.ocr-footer{text-align:center;font-size:11px;color:var(--ocr-muted);padding:0 0 9px;opacity:.8}
.ocr-footer a{color:inherit;text-decoration:none;font-weight:600}
.ocr-grounded{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600}
.ocr-grounded svg{width:11px;height:11px}
.ocr-grounded[data-level="high"]{color:#0B7A47;background:color-mix(in srgb,#0B7A47 11%,transparent)}
.ocr-grounded[data-level="mid"]{color:#946200;background:color-mix(in srgb,#C98A00 14%,transparent)}
.ocr-grounded[data-level="low"]{color:#B4232A;background:color-mix(in srgb,#B4232A 11%,transparent)}
.ocr-saved{margin-top:10px}
.ocr-row-agent .ocr-avatar-agent{background:var(--ocr-text);color:var(--ocr-bg)}
.ocr-agent-name{font-size:12px;font-weight:650;color:var(--ocr-muted);margin-bottom:4px}
.ocr-agent-bubble{padding:10px 14px;border-radius:var(--ocr-bubble-radius);border-top-left-radius:6px;background:var(--ocr-surface);border:1px solid var(--ocr-border)}
.ocr-handoff-offer{display:inline-flex;align-items:center;gap:7px;margin-top:10px;padding:7px 12px;border-radius:999px;border:1px solid var(--ocr-border);background:var(--ocr-surface);font-size:13px;font-weight:600;transition:border-color .15s}
.ocr-handoff-offer:hover{border-color:var(--ocr-primary)}
.ocr-handoff-offer svg{width:15px;height:15px}
.ocr-handoff-bar{display:flex;align-items:center;gap:8px;margin:0 12px;padding:8px 12px;border-radius:calc(var(--ocr-radius) * .5);background:var(--ocr-surface);border:1px solid var(--ocr-border);font-size:12.5px;color:var(--ocr-muted)}
.ocr-handoff-bar span:nth-child(2){flex:1}
.ocr-handoff-bar button{font-size:12.5px;font-weight:650;color:var(--ocr-primary);text-decoration:underline;text-underline-offset:2px}
.ocr-handoff-dot{width:8px;height:8px;border-radius:50%;background:#C98A00;flex-shrink:0;animation:ocr-breathe 1.6s ease-in-out infinite}
.ocr-handoff-dot[data-live="true"]{background:#19C39A;animation:none}
.ocr-lead{display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:calc(var(--ocr-radius) * .6);background:var(--ocr-surface);border:1px solid var(--ocr-border);animation:ocr-fade .2s ease}
.ocr-lead-title{font-weight:700;font-size:15px}
.ocr-lead-desc{margin:-4px 0 2px;color:var(--ocr-muted);font-size:13px}
.ocr-lead-field{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600}
.ocr-lead-field input{height:38px;padding:0 11px;border-radius:calc(var(--ocr-radius) * .4);border:1px solid var(--ocr-border);background:var(--ocr-bg);color:var(--ocr-text);font:inherit;font-size:14px;font-weight:400;outline:0}
.ocr-lead-field input:focus{border-color:var(--ocr-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--ocr-primary) 16%,transparent)}
.ocr-lead-err{font-size:12.5px;color:#B4232A}
.ocr-lead-actions{display:flex;align-items:center;gap:12px;margin-top:2px}
.ocr-lead-submit{height:38px;padding:0 18px;border-radius:calc(var(--ocr-radius) * .4);background:var(--ocr-primary);color:var(--ocr-primary-text);font-weight:650}
.ocr-lead-submit:disabled{opacity:.6}
.ocr-lead-skip{font-size:13px;color:var(--ocr-muted)}
.ocr-lead-skip:hover{color:var(--ocr-text)}
.ocr-launcher img{width:100%;height:100%;object-fit:cover;border-radius:inherit}
.ocr-launcher[data-icon="avatar"]{overflow:hidden;padding:0}
.ocr-launcher[data-shape="pill"][data-icon="avatar"] img{width:28px;height:28px;border-radius:50%}
.ocr-launcher[data-shape="pill"][data-icon="avatar"]{padding:0 20px 0 10px}

/* Opening animations */
.ocr-floating[data-anim="slide"] .ocr-panel{animation:ocr-slide .32s cubic-bezier(.16,1,.3,1)}
.ocr-floating[data-anim="fade"] .ocr-panel{animation:ocr-fade .22s ease}
.ocr-floating[data-anim="none"] .ocr-panel{animation:none}
@keyframes ocr-slide{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.ocr-panel,.ocr-teaser{animation:none!important}.ocr-launcher{transition:none}}

/* Density */
.ocr-root[data-density="compact"] .ocr-messages{gap:12px;padding:14px 12px 8px}
.ocr-root[data-density="compact"] .ocr-header{padding:9px 10px 9px 12px}
.ocr-root[data-density="compact"] .ocr-bubble-user{padding:7px 11px}
.ocr-root[data-density="compact"] .ocr-suggestion{padding:8px 11px}
.ocr-root[data-density="compact"] .ocr-composer{padding:8px 10px 10px}
.ocr-root[data-density="spacious"] .ocr-messages{gap:28px;padding:26px 22px 16px}
.ocr-root[data-density="spacious"] .ocr-header{padding:18px 14px 18px 20px}
.ocr-root[data-density="spacious"] .ocr-bubble-user{padding:12px 17px}
.ocr-root[data-density="spacious"] .ocr-composer{padding:12px 16px 16px}

/* Header */
.ocr-root[data-header="minimal"] .ocr-header{background:var(--ocr-bg);color:var(--ocr-text)}

/* Answers in bubbles */
.ocr-root[data-messages="bubbles"] .ocr-row:not(.ocr-row-user):not(.ocr-row-agent) .ocr-content{display:inline-block;max-width:100%;padding:10px 14px;background:var(--ocr-surface);border:1px solid var(--ocr-border);border-radius:var(--ocr-bubble-radius);border-top-left-radius:6px}
.ocr-root[data-avatars="false"] .ocr-row>.ocr-avatar-sm{display:none}

/* Starter questions as chips */
.ocr-root[data-suggestions="chips"] .ocr-suggestions{flex-direction:row;flex-wrap:wrap}
.ocr-root[data-suggestions="chips"] .ocr-suggestion{width:auto;padding:7px 13px;border-radius:999px;font-size:13.5px}
.ocr-root[data-suggestions="chips"] .ocr-suggestion:hover{transform:translateY(-1px)}
.ocr-root[data-suggestions="chips"] .ocr-suggestion svg{display:none}

/* Input styles */
.ocr-root[data-input="outlined"] .ocr-input-wrap{background:var(--ocr-bg);border-width:1.5px}
.ocr-root[data-input="underline"] .ocr-input-wrap{background:transparent;border-width:0 0 2px;border-radius:0;padding-left:2px}
.ocr-root[data-input="underline"] .ocr-input-wrap:focus-within{box-shadow:none}

/* Timestamps, disclaimer, teaser */
.ocr-time{display:block;margin-top:4px;font-size:11px;color:var(--ocr-muted);opacity:.85}
.ocr-row-user .ocr-time{text-align:right}
.ocr-user-col{display:flex;flex-direction:column;align-items:flex-end;max-width:84%}
.ocr-user-col .ocr-bubble-user{max-width:100%}
.ocr-disclaimer{padding:0 16px 6px;text-align:center;font-size:11.5px;color:var(--ocr-muted)}
.ocr-teaser{position:absolute;bottom:calc(var(--ocr-launcher-size,58px) + 12px);right:0;display:flex;align-items:flex-start;gap:8px;width:max-content;max-width:min(280px,calc(100vw - 40px));padding:11px 10px 11px 14px;background:var(--ocr-bg);color:var(--ocr-text);border:1px solid var(--ocr-border);border-radius:calc(var(--ocr-radius) * .7);border-bottom-right-radius:6px;box-shadow:0 12px 30px -10px rgba(15,18,40,.35);font-size:14px;font-weight:550;text-align:left;cursor:pointer;animation:ocr-pop .3s cubic-bezier(.16,1,.3,1)}
.ocr-floating[data-position="bottom-left"] .ocr-teaser{right:auto;left:0;border-bottom-right-radius:calc(var(--ocr-radius) * .7);border-bottom-left-radius:6px}
.ocr-teaser-close{display:grid;place-items:center;width:20px;height:20px;border-radius:6px;color:var(--ocr-muted);flex-shrink:0}
.ocr-teaser-close:hover{background:var(--ocr-surface);color:var(--ocr-text)}
.ocr-teaser-close svg{width:13px;height:13px}
@media (max-width:520px){.ocr-floating[data-hide-mobile="true"]{display:none}}
.ocr-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);border:0}
@media (prefers-reduced-motion:reduce){.ocr-root *,.ocr-root *::before,.ocr-root *::after{animation:none!important;transition:none!important}}
`;
