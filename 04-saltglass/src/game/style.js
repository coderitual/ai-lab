// The page's own look: HUD, menus, title, touch controls. Kept as a string so that the build is one script.

export const CSS = /* css */ `
:root {
  --iv: #f3e7d0;
  --co: #ff6b45;
  --se: #7df0dc;
  --am: #ffb469;
  --ink: #070b10;
  --u: clamp(9px, 1.02vmin + 2.2px, 16px);
  --text: "Saltglass Text", system-ui, sans-serif;
  --display: "Saltglass Display", system-ui, sans-serif;
  --hand: "Saltglass Tidehand", system-ui, sans-serif;
}
* {
  box-sizing: border-box;
}
html,
body {
  margin: 0;
  height: 100%;
  background: #05070b;
  overflow: hidden;
  overscroll-behavior: none;
  -webkit-text-size-adjust: 100%;
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none;
  user-select: none;
  touch-action: none;
}
body {
  position: fixed;
  inset: 0;
  color: var(--iv);
  font-family: var(--text);
  font-size: calc(var(--u) * 1.45);
  line-height: 1.28;
}
#c {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  outline: none;
}
#ui {
  position: absolute;
  inset: 0;
  padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
}
.hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  text-shadow:
    0 0 0.5em rgba(0, 0, 0, 0.75),
    0 0.06em 0.1em rgba(0, 0, 0, 0.6);
  transition: opacity 0.35s;
}
.hud.hush > *:not(.subs):not(.place) {
  opacity: 0;
}
.hud > * {
  position: absolute;
  transition:
    opacity 0.3s,
    transform 0.3s;
}
.off {
  opacity: 0 !important;
  visibility: hidden;
}
.fade {
  position: absolute;
  inset: 0;
  background: #040609;
  display: none;
  pointer-events: none;
}
/* bearing tape */
.tape {
  top: calc(env(safe-area-inset-top) + var(--u) * 1.1);
  left: 50%;
  width: calc(var(--u) * 40);
  max-width: 56vw;
  transform: translateX(-50%);
  text-align: center;
}
/* a breath of shade behind them, for when they stand before a lit sign */
.tape:before,
.docket:before {
  content: "";
  position: absolute;
  z-index: -1;
  pointer-events: none;
}
.tape:before {
  inset: calc(var(--u) * -3) calc(var(--u) * -4) calc(var(--u) * -2.4);
  background: radial-gradient(closest-side, rgba(5, 8, 12, 0.36), rgba(5, 8, 12, 0.22) 50%, transparent);
}
.docket:before {
  inset: calc(var(--u) * -3) calc(var(--u) * -7) calc(var(--u) * -3) calc(var(--u) * -4);
  background: radial-gradient(farthest-side at 25% 45%, rgba(5, 8, 12, 0.4), rgba(5, 8, 12, 0.24) 50%, transparent);
}
.tape canvas {
  width: 100%;
  display: block;
  filter: drop-shadow(0 0 5px rgba(0, 0, 0, 0.65));
}
.clock {
  margin-top: calc(var(--u) * -0.1);
  display: flex;
  justify-content: center;
  gap: 0.9em;
  align-items: baseline;
  font-size: calc(var(--u) * 1.25);
}
.clock b {
  font: 400 1.25em var(--display);
  letter-spacing: 0.06em;
}
.clock i {
  font-style: normal;
  color: var(--se);
  opacity: 0.92;
}
/* docket */
.docket {
  top: calc(env(safe-area-inset-top) + var(--u) * 2.2);
  left: calc(env(safe-area-inset-left) + var(--u) * 2.6);
  max-width: calc(var(--u) * 27);
  padding-left: calc(var(--u) * 1.2);
  border-left: 3px solid var(--co);
  transform: perspective(70em) rotateY(7deg);
  transform-origin: 0 0;
}
.docket h3 {
  margin: 0 0 0.35em;
  font: 400 calc(var(--u) * 1.45) var(--display);
  letter-spacing: 0.09em;
  text-transform: uppercase;
}
.docket ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.docket li {
  position: relative;
  padding-left: 1.35em;
  margin: 0.22em 0;
  font-size: calc(var(--u) * 1.5);
}
.docket li:before {
  content: "";
  position: absolute;
  left: 0.1em;
  top: 0.32em;
  width: 0.58em;
  height: 0.58em;
  border: 2px solid var(--co);
  transform: rotate(45deg);
}
.docket li.now:before {
  background: var(--co);
  box-shadow: 0 0 0.7em var(--co);
}
.docket li.opt {
  opacity: 0.72;
}
.docket li.opt:before {
  border-color: var(--se);
  border-radius: 50%;
}
.docket li.done {
  opacity: 0.5;
  text-decoration: line-through;
}
.docket li.done:before {
  background: var(--iv);
  border-color: var(--iv);
}
.docket li i {
  display: block;
  font-style: normal;
  color: var(--am);
  font-size: 0.86em;
}
.docket.new {
  animation: slip 0.7s ease;
}
@keyframes slip {
  0% {
    opacity: 0;
    transform: perspective(70em) rotateY(7deg) translateX(-1.4em);
  }
  100% {
    opacity: 1;
  }
}
/* scope */
.scope {
  left: calc(env(safe-area-inset-left) + var(--u) * 1.6);
  bottom: calc(env(safe-area-inset-bottom) + var(--u) * 1.5);
  width: calc(var(--u) * 21);
  height: calc(var(--u) * 21);
}
.scope canvas {
  width: 100%;
  height: 100%;
  display: block;
}
.speed {
  position: absolute;
  left: 100%;
  bottom: calc(var(--u) * 1.5);
  margin-left: calc(var(--u) * -1.2);
  display: flex;
  align-items: baseline;
  gap: 0.35em;
}
.speed b {
  font: 400 calc(var(--u) * 5) var(--display);
  letter-spacing: 0.02em;
  line-height: 0.8;
}
.speed i {
  font-style: normal;
  font-size: calc(var(--u) * 1.35);
  opacity: 0.8;
}
.box {
  left: calc(env(safe-area-inset-left) + var(--u) * 23.4);
  bottom: calc(env(safe-area-inset-bottom) + var(--u) * 7.6);
  font-size: calc(var(--u) * 1.3);
  display: flex;
  gap: 0.6em;
  align-items: center;
}
.box i {
  display: block;
  width: calc(var(--u) * 7);
  height: 0.42em;
  border: 1.5px solid var(--iv);
  padding: 1px;
  background: linear-gradient(var(--iv), var(--iv)) no-repeat 0 0 / var(--v, 100%) 100% content-box;
}
.box.low i {
  border-color: var(--co);
  background-image: linear-gradient(var(--co), var(--co));
}
/* tool */
.tool {
  right: calc(env(safe-area-inset-right) + var(--u) * 2.4);
  bottom: calc(env(safe-area-inset-bottom) + var(--u) * 2);
  text-align: right;
  display: grid;
  grid-template-columns: auto auto;
  gap: 0.1em 0.9em;
  align-items: end;
  justify-content: end;
  transform: perspective(70em) rotateY(-7deg);
  transform-origin: 100% 100%;
}
.tool .name {
  grid-column: 1/3;
  font-size: calc(var(--u) * 1.3);
}
.tool .name b {
  font: 400 1.2em var(--display);
  letter-spacing: 0.08em;
  margin-right: 0.6em;
}
.tool .name i {
  font-style: normal;
  color: var(--se);
}
.vials {
  display: flex;
  gap: calc(var(--u) * 0.55);
  align-items: center;
}
.vials u {
  display: block;
  width: calc(var(--u) * 4.6);
  height: calc(var(--u) * 1.7);
  border: 2px solid var(--iv);
  border-radius: calc(var(--u) * 0.85);
  padding: 2px;
  text-decoration: none;
  overflow: hidden;
}
.vials s {
  display: block;
  height: 100%;
  width: 100%;
  border-radius: calc(var(--u) * 0.6);
  background: var(--se);
  box-shadow: 0 0 1em var(--se);
  text-decoration: none;
  transform-origin: 0 50%;
  transition: transform 0.12s;
}
.vials u.out {
  border-color: var(--co);
}
.count b {
  font: 400 calc(var(--u) * 3.4) var(--display);
  line-height: 0.85;
}
.count i {
  font-style: normal;
  opacity: 0.7;
  margin-left: 0.4em;
}
/* keys */
.keys {
  right: calc(env(safe-area-inset-right) + var(--u) * 2.4);
  bottom: calc(env(safe-area-inset-bottom) + var(--u) * 11.5);
  text-align: right;
  font-size: calc(var(--u) * 1.35);
  transform: perspective(70em) rotateY(-7deg);
  transform-origin: 100% 100%;
}
.keys div {
  margin: 0.38em 0;
  opacity: 0.92;
}
kbd {
  display: inline-block;
  min-width: 1.75em;
  padding: 0.12em 0.42em 0.1em;
  margin-left: 0.7em;
  font: inherit;
  font-size: 0.92em;
  text-align: center;
  border: 1.6px solid var(--iv);
  border-radius: 0.95em;
  color: var(--iv);
  background: rgba(7, 11, 16, 0.42);
}
kbd:empty {
  display: none;
}
/* centre */
.cross {
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
}
.cross i {
  position: absolute;
  width: calc(var(--u) * 0.95);
  height: 2px;
  background: var(--iv);
  box-shadow: 0 0 4px #000;
  left: 0;
  top: -1px;
  transform-origin: 0 50%;
}
.cross i:nth-child(1) {
  transform: rotate(-90deg) translateX(var(--s, 12px));
}
.cross i:nth-child(2) {
  transform: rotate(30deg) translateX(var(--s, 12px));
}
.cross i:nth-child(3) {
  transform: rotate(150deg) translateX(var(--s, 12px));
}
.cross b {
  position: absolute;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--co);
  left: -2px;
  top: -2px;
  box-shadow: 0 0 6px var(--co);
}
.cross.bare i {
  opacity: 0;
}
.cross.bare b {
  background: var(--iv);
  box-shadow: none;
  opacity: 0.7;
}
.cross.hit i {
  background: var(--co);
  width: calc(var(--u) * 1.4);
}
.prompt {
  left: 50%;
  bottom: 24%;
  transform: translate(-50%, 8px);
  opacity: 0;
  display: flex;
  gap: 1.1em;
}
.prompt.in {
  opacity: 1;
  transform: translate(-50%, 0);
  pointer-events: auto;
}
.prompt button {
  font: inherit;
  font-size: calc(var(--u) * 1.5);
  color: var(--iv);
  background: rgba(7, 11, 16, 0.66);
  border: 0;
  border-left: 3px solid var(--co);
  padding: 0.5em 0.95em 0.46em 0.7em;
  display: flex;
  gap: 0.55em;
  align-items: center;
  white-space: nowrap;
  cursor: pointer;
}
.prompt kbd {
  margin: 0;
}
.prompt button b {
  font: 400 1.02em var(--display);
  letter-spacing: 0.05em;
}
.prompt button span {
  opacity: 0.8;
}
.mark {
  left: 0;
  top: 0;
  width: calc(var(--u) * 2.6);
  margin: calc(var(--u) * -1.3) 0 0 calc(var(--u) * -1.3);
  text-align: center;
  transition: opacity 0.3s;
}
.mark svg {
  display: block;
  width: 100%;
  overflow: visible;
  filter: drop-shadow(0 0 4px rgba(0, 0, 0, 0.8));
}
.mark path {
  fill: none;
  stroke: var(--co);
  stroke-width: 3.4;
}
.mark circle {
  fill: var(--co);
}
.mark i {
  font-style: normal;
  font-size: calc(var(--u) * 1.15);
  display: block;
  margin: 0.2em -2em 0;
  color: var(--iv);
}
.subs {
  left: 50%;
  bottom: 11%;
  transform: translateX(-50%);
  max-width: min(44em, 82vw);
  text-align: center;
  text-wrap: balance;
  font-size: calc(var(--u) * 1.85);
  opacity: 0;
  padding: 0.35em 0.8em 0.4em;
  background: rgba(5, 8, 12, 0.55);
}
.subs.in {
  opacity: 1;
}
.subs b {
  font: 400 0.78em var(--display);
  letter-spacing: 0.1em;
  color: var(--am);
  display: block;
  text-transform: uppercase;
}
.place {
  left: calc(env(safe-area-inset-left) + 5vw);
  top: 36%;
  opacity: 0;
  transform: translateX(-1.5em);
  pointer-events: none;
}
.place.in {
  opacity: 1;
  transform: none;
  transition:
    opacity 0.9s,
    transform 0.9s;
}
.place b {
  display: block;
  font: 400 clamp(30px, 8.4vmin, 92px) var(--display);
  letter-spacing: 0.045em;
  line-height: 0.95;
  text-transform: uppercase;
}
.place i {
  font-style: normal;
  font-size: clamp(14px, 2.7vmin, 28px);
  color: var(--am);
}
.news {
  left: 50%;
  top: 21%;
  transform: translate(-50%, -0.5em);
  opacity: 0;
  font-size: calc(var(--u) * 1.7);
  background: rgba(7, 11, 16, 0.6);
  padding: 0.42em 1.1em;
  border-bottom: 2px solid var(--se);
  text-align: center;
}
.news.in {
  opacity: 1;
  transform: translate(-50%, 0);
}
.news.bad {
  border-color: var(--co);
}
.news b {
  font-family: var(--display);
  font-weight: 400;
  letter-spacing: 0.05em;
}
.score {
  right: calc(env(safe-area-inset-right) + var(--u) * 2.6);
  top: calc(env(safe-area-inset-top) + var(--u) * 2);
  text-align: right;
}
.score b {
  font: 400 calc(var(--u) * 4.6) var(--display);
  line-height: 0.9;
  display: block;
}
.score i {
  font-style: normal;
}
.score .bar {
  height: 4px;
  width: calc(var(--u) * 15);
  background: rgba(243, 231, 208, 0.22);
  margin: 0.4em 0 0 auto;
}
.score .bar u {
  display: block;
  height: 100%;
  background: var(--co);
  width: 100%;
}
.pops {
  inset: 0;
}
.pop {
  position: absolute;
  transform: translate(-50%, -50%);
  font: 400 calc(var(--u) * 2.3) var(--display);
  animation: pop 0.9s ease-out forwards;
}
.pop.big {
  color: var(--am);
  font-size: calc(var(--u) * 3);
}
@keyframes pop {
  0% {
    opacity: 0;
    transform: translate(-50%, 0) scale(0.7);
  }
  15% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -170%);
  }
}
/* title */
.title {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-rows: 1fr auto;
  padding: calc(env(safe-area-inset-top) + 5vmin) calc(env(safe-area-inset-right) + 6vmin)
    calc(env(safe-area-inset-bottom) + 5vmin) calc(env(safe-area-inset-left) + 6vmin);
  background:
    linear-gradient(90deg, rgba(4, 7, 11, 0.72), rgba(4, 7, 11, 0.18) 55%, transparent),
    linear-gradient(0deg, rgba(4, 7, 11, 0.6), transparent 40%);
  transition: opacity 0.6s;
}
.title.gone {
  opacity: 0;
  pointer-events: none;
}
.title h1 {
  margin: 0;
  align-self: center;
  font: 400 clamp(46px, 15.5vmin, 200px) var(--display);
  letter-spacing: 0.035em;
  line-height: 0.86;
}
.title h1 small {
  display: block;
  font: 400 clamp(15px, 3vmin, 30px)/1.3 var(--text);
  letter-spacing: 0.02em;
  margin: 1.1em 0 0 0.15em;
  color: var(--iv);
  max-width: 26em;
}
.title h1 em {
  font: 400 clamp(13px, 2.5vmin, 26px) var(--hand);
  display: block;
  color: var(--am);
  letter-spacing: 0.22em;
  margin: 0 0 0.7em 0.2em;
}
.row {
  display: flex;
  gap: 1em;
  flex-wrap: wrap;
  align-items: center;
}
.btn {
  font: 400 clamp(17px, 2.9vmin, 28px) var(--display);
  letter-spacing: 0.06em;
  color: var(--iv);
  background: rgba(7, 11, 16, 0.5);
  border: 2px solid var(--iv);
  border-radius: 2em;
  padding: 0.52em 1.35em 0.46em;
  cursor: pointer;
  min-height: 44px;
}
.btn.main {
  background: var(--co);
  border-color: var(--co);
  color: #1a0904;
}
.sel {
  outline: 3px solid var(--se);
  outline-offset: 3px;
}
.flt.sel circle:first-child {
  stroke: var(--se);
  stroke-width: 3;
}
.btn:hover,
.btn:focus-visible {
  outline: none;
  background: var(--iv);
  color: var(--ink);
  border-color: var(--iv);
}
.fine {
  font-size: clamp(12px, 1.75vmin, 17px);
  opacity: 0.75;
  margin-left: auto;
  max-width: 34em;
  text-align: right;
}
/* menus */
.sheet {
  position: absolute;
  inset: 0;
  display: none;
  background: linear-gradient(
    90deg,
    rgba(6, 9, 14, 0.88),
    rgba(6, 9, 14, 0.14) 37%,
    rgba(6, 9, 14, 0.14) 63%,
    rgba(6, 9, 14, 0.84)
  );
  font-size: calc(var(--u) * 1.55);
}
.sheet.dim {
  background: rgba(6, 9, 14, 0.86);
}
.sheet.in {
  display: grid;
  grid-template-rows: auto 1fr auto;
  grid-template-columns: minmax(0, 1fr);
  padding: calc(env(safe-area-inset-top) + var(--u) * 1.8) calc(env(safe-area-inset-right) + var(--u) * 3)
    calc(env(safe-area-inset-bottom) + var(--u) * 1.4) calc(env(safe-area-inset-left) + var(--u) * 3);
}
.tabs {
  display: flex;
  gap: calc(var(--u) * 2.6);
  align-items: baseline;
  border-bottom: 1.5px solid rgba(243, 231, 208, 0.35);
  padding-bottom: 0.55em;
}
.tabs button {
  font: 400 calc(var(--u) * 1.9) var(--display);
  letter-spacing: 0.09em;
  background: none;
  border: 0;
  color: var(--iv);
  opacity: 0.55;
  padding: 0.3em 0;
  cursor: pointer;
  position: relative;
  min-height: 34px;
}
.tabs button.on {
  opacity: 1;
}
.tabs button.on:after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -0.62em;
  height: 4px;
  background: var(--co);
}
.tabs .x {
  margin-left: auto;
  opacity: 0.9;
  font-size: calc(var(--u) * 1.5);
}
.tabs span {
  opacity: 0.75;
  font-size: calc(var(--u) * 1.35);
}
.foot {
  display: flex;
  gap: 2em;
  font-size: calc(var(--u) * 1.3);
  opacity: 0.85;
  padding-top: 0.6em;
  justify-content: flex-end;
}
.kit {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 3vw;
  padding-top: calc(var(--u) * 1.6);
  min-height: 0;
}
.kit h4,
.chart h4,
.traits h4 {
  font: 400 calc(var(--u) * 1.25) var(--display);
  letter-spacing: 0.12em;
  margin: 0 0 0.5em;
  color: var(--am);
  text-transform: uppercase;
}
.drawer {
  border-left: 3px solid rgba(243, 231, 208, 0.4);
  padding: 0.55em 0.9em 0.5em;
  margin: 0 0 0.55em;
  background: rgba(243, 231, 208, 0.06);
  display: grid;
  grid-template-columns: 3.4em minmax(0, 1fr) auto;
  gap: 0 0.8em;
  align-items: center;
  cursor: pointer;
  width: 100%;
  color: inherit;
  font: inherit;
  text-align: left;
  border-top: 0;
  border-right: 0;
  border-bottom: 0;
}
.drawer.on,
.drawer:hover {
  border-color: var(--co);
  background: rgba(255, 107, 69, 0.14);
}
.drawer svg {
  width: 3.4em;
  height: 2.5em;
}
.drawer b {
  font-weight: 400;
  font-size: 1.08em;
}
.drawer i {
  font-style: normal;
  opacity: 0.7;
  font-size: 0.86em;
  display: block;
}
.drawer u {
  text-decoration: none;
  color: var(--se);
  font-size: 0.92em;
}
.card {
  align-self: end;
  background: rgba(7, 11, 16, 0.72);
  border-top: 3px solid var(--se);
  padding: 0.9em 1.1em 1em;
}
.card h2 {
  font: 400 calc(var(--u) * 2.5) var(--display);
  letter-spacing: 0.05em;
  margin: 0;
}
.card p {
  margin: 0.4em 0 0.7em;
  opacity: 0.88;
}
.stat {
  display: grid;
  grid-template-columns: 8.5em 1fr 3em;
  gap: 0.7em;
  align-items: center;
  font-size: 0.92em;
  margin: 0.2em 0;
}
.stat div {
  height: 0.42em;
  background: rgba(243, 231, 208, 0.18);
}
.stat div u {
  display: block;
  height: 100%;
  background: var(--iv);
}
.stat span:last-child {
  text-align: right;
  color: var(--se);
}
.traits {
  position: relative;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr minmax(15em, 21em);
  gap: 2vw;
  padding-top: calc(var(--u) * 0.8);
}
.traits svg {
  width: 100%;
  height: 100%;
  min-height: 0;
  display: block;
  overflow: visible;
}
.traits text {
  font-family: var(--text);
  fill: var(--iv);
  paint-order: stroke;
  stroke: rgba(6, 9, 14, 0.85);
  stroke-width: 5px;
  stroke-linejoin: round;
}
.traits text.h {
  font-family: var(--display);
  letter-spacing: 0.06em;
}
.flt {
  cursor: pointer;
}
.flt circle {
  transition: fill 0.2s;
}
.chart {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 3vw;
  padding-top: calc(var(--u) * 1.4);
  min-height: 0;
}
.chart canvas {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: 0 0;
  min-height: 0;
}
.chart ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
.chart li {
  padding: 0.45em 0;
  border-bottom: 1px solid rgba(243, 231, 208, 0.16);
}
.chart li.done {
  opacity: 0.55;
}
.opts {
  display: grid;
  gap: min(0.75em, 1.5vh);
  overflow: auto;
  touch-action: pan-y;
  align-content: start;
  max-width: 36em;
  padding-top: calc(var(--u) * 1.8);
}
.opts label {
  display: flex;
  justify-content: space-between;
  gap: 1em;
  align-items: center;
}
.seg {
  display: flex;
  gap: 0.35em;
}
.seg button {
  font: inherit;
  color: var(--iv);
  background: none;
  border: 1.6px solid rgba(243, 231, 208, 0.45);
  border-radius: 1.4em;
  padding: 0.32em 0.95em;
  cursor: pointer;
  min-height: 36px;
}
.seg button.on {
  background: var(--iv);
  color: var(--ink);
  border-color: var(--iv);
}
/* talk */
.talk {
  position: absolute;
  left: 50%;
  bottom: 7%;
  transform: translateX(-50%);
  display: none;
  gap: 0.6em;
  flex-direction: column;
  align-items: stretch;
  min-width: min(26em, 86vw);
}
.talk.in {
  display: flex;
}
.talk button {
  font: inherit;
  font-size: calc(var(--u) * 1.65);
  text-align: left;
  color: var(--iv);
  background: rgba(7, 11, 16, 0.74);
  border: 0;
  border-left: 3px solid var(--se);
  padding: 0.55em 1em;
  cursor: pointer;
  min-height: 42px;
}
.talk button:hover,
.talk button:first-child {
  border-color: var(--co);
}
.talk kbd {
  margin: 0 0.8em 0 0;
}
/* telephone */
.call {
  right: calc(env(safe-area-inset-right) + var(--u) * 2.4);
  top: calc(env(safe-area-inset-top) + var(--u) * 2.2);
  display: flex;
  gap: calc(var(--u) * 0.9);
  align-items: flex-end;
  flex-direction: row-reverse;
  opacity: 0;
  transform: translateX(1.5em);
  text-align: right;
}
.call.in {
  opacity: 1;
  transform: none;
}
.call canvas {
  width: calc(var(--u) * 8.4);
  border: 2px solid var(--iv);
  border-radius: calc(var(--u) * 0.9);
  display: block;
}
.call.ringing {
  pointer-events: auto;
  cursor: pointer;
}
.call.ringing canvas {
  border-color: var(--co);
}
.call b {
  font: 400 calc(var(--u) * 1.7) var(--display);
  letter-spacing: 0.06em;
  display: block;
}
.call i {
  font-style: normal;
  color: var(--se);
  font-size: calc(var(--u) * 1.25);
}
.call u {
  display: block;
  height: 4px;
  width: calc(var(--u) * 9);
  background: var(--co);
  margin: 0.5em 0 0 auto;
  transform-origin: 100% 50%;
}
/* the end */
.endcard {
  position: absolute;
  inset: 0;
  display: none;
  place-content: center;
  justify-items: start;
  gap: 0.7em;
  padding: 8vmin;
  background: linear-gradient(90deg, rgba(4, 7, 11, 0.9), rgba(4, 7, 11, 0.35));
  font-size: calc(var(--u) * 1.7);
}
.endcard.in {
  display: grid;
}
.endcard h2 {
  font: 400 clamp(40px, 12vmin, 130px) var(--display);
  letter-spacing: 0.04em;
  line-height: 0.9;
  margin: 0;
}
.endcard p {
  margin: 0;
  max-width: 34em;
  text-wrap: balance;
}
.sum {
  display: flex;
  gap: 2.4em;
  margin: 0.8em 0 1em;
}
.sum i {
  font-style: normal;
  color: var(--am);
  display: block;
}
.sum b {
  font: 400 calc(var(--u) * 3.6) var(--display);
}
/* touch */
.touch {
  position: absolute;
  inset: 0;
  pointer-events: none;
  display: none;
}
.touch.in {
  display: block;
}
.touch [data-b] {
  position: absolute;
  pointer-events: auto;
  width: var(--d, 64px);
  height: var(--d, 64px);
  border-radius: 50%;
  border: 2px solid rgba(243, 231, 208, 0.75);
  background: rgba(7, 11, 16, 0.34);
  color: var(--iv);
  font: 400 clamp(10.5px, calc(var(--d, 64px) * 0.19), 16px) var(--display);
  letter-spacing: 0.03em;
  display: grid;
  place-items: center;
  opacity: 0.8;
}
.touch [data-b].on {
  background: var(--co);
  border-color: var(--co);
  color: #1a0904;
  opacity: 1;
}
.touch .set {
  display: none;
}
.touch[data-for="ride"] .ride,
.touch[data-for="foot"] .foot {
  display: block;
}
.touch[data-tool="no"] .foot [data-b="fire"],
.touch[data-tool="no"] .foot [data-b="draw"] {
  display: none;
}
.touch:not([data-tool="out"]) .foot [data-b="aim"],
.touch:not([data-tool="out"]) .foot [data-b="reload"] {
  display: none;
}
.touch .stick {
  position: absolute;
  width: 124px;
  height: 124px;
  margin: -62px 0 0 -62px;
  border-radius: 50%;
  border: 2px solid rgba(243, 231, 208, 0.34);
  background: rgba(7, 11, 16, 0.2);
  left: calc(env(safe-area-inset-left) + 104px);
  top: calc(100% - var(--thumb) - env(safe-area-inset-bottom));
  opacity: 0.55;
}
.touch .stick u {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 52px;
  height: 52px;
  margin: -26px 0 0 -26px;
  border-radius: 50%;
  background: rgba(243, 231, 208, 0.62);
}
.touch .stick.live {
  opacity: 1;
}
.touch[data-for="talk"] .stick {
  display: none;
}
.is-touch .keys {
  display: none;
}
/* the dial's size, and how far up the thumb rests */
.is-touch {
  --dial: calc(var(--u) * 13.5);
  --thumb: 118px;
}
.is-touch .scope {
  left: calc(env(safe-area-inset-left) + 8px);
  top: calc(env(safe-area-inset-top) + var(--u) * 11);
  bottom: auto;
  width: var(--dial);
  height: var(--dial);
}
.is-touch .speed {
  left: auto;
  right: auto;
  margin: 0;
  bottom: calc(var(--u) * -3.8);
  left: calc(var(--u) * 3);
}
.is-touch .speed b {
  font-size: calc(var(--u) * 3.4);
}
.is-touch .tool {
  bottom: auto;
  top: calc(env(safe-area-inset-top) + var(--u) * 5.6);
  right: calc(env(safe-area-inset-right) + 74px);
}
.is-touch .box {
  left: calc(env(safe-area-inset-left) + var(--u) * 2.6);
  bottom: auto;
  top: calc(env(safe-area-inset-top) + var(--u) * 28.6);
}
.is-touch .call {
  right: calc(env(safe-area-inset-right) + 74px);
}
.is-touch .place {
  left: calc(env(safe-area-inset-left) + var(--u) * 19);
}
.is-touch .place b {
  font-size: clamp(26px, 7.4vmin, 64px);
}
.touch[data-tool="no"] [data-b="low"] {
  right: calc(env(safe-area-inset-right) + 34px) !important;
}
.is-touch .prompt {
  bottom: 31%;
}
.is-touch .score {
  top: calc(env(safe-area-inset-top) + var(--u) * 10);
}
@media (orientation: landscape) {
  .is-touch .subs {
    /* between the thumbs */
    left: calc(env(safe-area-inset-left) + 172px);
    right: calc(env(safe-area-inset-right) + 208px);
    width: fit-content;
    max-width: 44em;
    margin: 0 auto;
    transform: none;
  }
  .is-touch .docket {
    max-width: calc(var(--u) * 37);
  }
  .is-touch .docket li i {
    display: inline;
    margin-left: 0.6em;
  }
  .is-touch .speed {
    left: 100%;
    bottom: calc(var(--u) * 2.6);
    margin-left: calc(var(--u) * 0.3);
  }
  .is-touch .scope {
    top: calc(env(safe-area-inset-top) + var(--u) * 9.7);
  }
  .is-touch .box {
    left: calc(env(safe-area-inset-left) + 8px + var(--dial) + var(--u) * 0.9);
    top: calc(env(safe-area-inset-top) + var(--dial) + var(--u) * 8.2);
  }
  .is-touch {
    --thumb: 98px;
  }
}
/* a phone on its side: where bars or a notch take from the height, the dial and the thumb share what is left */
@media (max-height: 440px) and (orientation: landscape) {
  .is-touch .score {
    top: calc(env(safe-area-inset-top) + var(--u) * 9.4);
  }
  .is-touch .score b {
    font-size: calc(var(--u) * 3.2);
  }
  .is-touch .subs {
    font-size: calc(var(--u) * 1.7);
    bottom: 8%;
  }
  .drawer {
    grid-template-columns: 2.8em minmax(0, 1fr) auto;
    padding: 0.2em 0.7em;
    margin-bottom: 0.4em;
  }
  .drawer svg {
    width: 2.8em;
  }
  .drawer i {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .card {
    padding: 0.6em 0.9em;
  }
  .card p {
    margin: 0.3em 0 0.5em;
  }
  .stat {
    grid-template-columns: 6.6em 1fr 3em;
    margin: 0.1em 0;
  }
  @supports (height: 1dvh) {
    .is-touch {
      --room: calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - var(--u) * 9.7);
      --dial: clamp(calc(var(--u) * 9), calc(var(--room) - 128px), calc(var(--u) * 13.5));
      --thumb: clamp(66px, calc(var(--room) - var(--u) * 13.5 - 62px), 98px);
    }
  }
}
@media (max-width: 740px) and (orientation: landscape) {
  .is-touch .clock {
    justify-content: flex-end;
  }
}
@media (max-width: 370px) {
  .touch .stick {
    left: calc(env(safe-area-inset-left) + 76px);
  }
  .touch [data-b="brake"] {
    right: calc(env(safe-area-inset-right) + 38px) !important;
    bottom: calc(env(safe-area-inset-bottom) + 130px) !important;
  }
  .touch [data-b="camera"] {
    right: calc(env(safe-area-inset-right) + 46px) !important;
    bottom: calc(env(safe-area-inset-bottom) + 210px) !important;
  }
  .touch [data-b="aim"] {
    right: calc(env(safe-area-inset-right) + 36px) !important;
    bottom: calc(env(safe-area-inset-bottom) + 130px) !important;
  }
  .touch [data-b="reload"] {
    right: calc(env(safe-area-inset-right) + 112px) !important;
    bottom: calc(env(safe-area-inset-bottom) + 124px) !important;
  }
  .touch [data-b="draw"] {
    right: calc(env(safe-area-inset-right) + 42px) !important;
    bottom: calc(env(safe-area-inset-bottom) + 206px) !important;
  }
  .touch [data-b="low"] {
    right: calc(env(safe-area-inset-right) + 124px) !important;
    bottom: calc(env(safe-area-inset-bottom) + 30px) !important;
  }
}
@media (max-height: 460px) and (orientation: landscape) {
  .opts {
    max-width: none;
    grid-template-columns: 1fr 1fr;
    gap: 0.8em 5vw;
  }
  .opts .row {
    grid-column: 1/3;
  }
}
@media (max-width: 1100px) and (orientation: landscape) {
  #ui:not(.is-touch) .subs {
    bottom: calc(env(safe-area-inset-bottom) + var(--u) * 10.8);
  }
}
@media (orientation: portrait) {
  :root {
    --u: clamp(8.5px, 2.05vw, 13px);
  }
  .tape {
    max-width: 92vw;
    width: calc(var(--u) * 40);
  }
  .docket {
    top: calc(env(safe-area-inset-top) + var(--u) * 9);
  }
  .is-touch .scope {
    top: calc(env(safe-area-inset-top) + var(--u) * 22.5);
  }
  .is-touch .box {
    top: calc(env(safe-area-inset-top) + var(--u) * 41.5);
  }
  .is-touch .tool {
    top: calc(env(safe-area-inset-top) + var(--u) * 9);
    right: calc(env(safe-area-inset-right) + var(--u) * 1.4);
  }
  .score,
  .is-touch .score {
    top: calc(env(safe-area-inset-top) + var(--u) * 17);
  }
  .tabs {
    flex-wrap: wrap;
    gap: 0 calc(var(--u) * 1.7);
  }
  .tabs button {
    letter-spacing: 0.03em;
    font-size: calc(var(--u) * 1.75);
  }
  .tabs span {
    order: 9;
    width: 100%;
    padding-bottom: 0.4em;
  }
  .tabs button.on:after {
    bottom: -0.1em;
  }
  .opts label {
    flex-wrap: wrap;
  }
  .kit,
  .chart,
  .traits {
    grid-template-columns: minmax(0, 1fr);
    overflow: auto;
    touch-action: pan-y;
  }
  .kit {
    align-content: start;
  }
  .kit .card {
    align-self: start;
  }
  .traits,
  .chart {
    align-content: start;
  }
  .chart canvas {
    height: auto;
  }
  .traits svg {
    height: auto;
  }
  .kit > .mid {
    order: -1;
    min-height: 38vh;
  }
  .subs {
    left: 5vw;
    right: 5vw;
    width: fit-content;
    max-width: none;
    margin: 0 auto;
    transform: none;
    bottom: 27%;
  }
  .is-touch .subs {
    bottom: calc(env(safe-area-inset-bottom) + 192px);
  }
  .is-touch .call {
    top: calc(env(safe-area-inset-top) + var(--u) * 9);
    right: calc(env(safe-area-inset-right) + var(--u) * 1.4);
    flex-direction: column-reverse;
    gap: calc(var(--u) * 0.6);
  }
  .is-touch .call u {
    width: calc(var(--u) * 8.4);
  }
  .prompt {
    bottom: 38%;
    flex-direction: column;
  }
  .title h1 {
    align-self: end;
    margin-bottom: 6vh;
  }
  .fine {
    margin: 0;
    text-align: left;
  }
}
/* upright, with little height: the dial smaller, the speed beside it */
@media (max-height: 740px) and (orientation: portrait) {
  .is-touch {
    --dial: calc(var(--u) * 10);
    --thumb: 82px;
  }
  .is-touch .speed {
    left: 100%;
    bottom: calc(var(--u) * 1.4);
    margin-left: calc(var(--u) * 0.3);
  }
  .is-touch .box {
    left: calc(env(safe-area-inset-left) + 8px + var(--dial) + var(--u) * 0.9);
    top: calc(env(safe-area-inset-top) + var(--dial) + var(--u) * 21);
  }
  .is-touch .subs {
    font-size: calc(var(--u) * 1.7);
  }
}
.still * {
  transition: none !important;
  animation: none !important;
}
@media (prefers-reduced-motion: reduce) {
  .docket.new,
  .pop {
    animation: none;
  }
}
/* loading */
#loading {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: grid;
  place-content: center;
  justify-items: start;
  gap: 18px;
  padding: 8vmin;
  background: #05070b;
  color: #f3e7d0;
  transition: opacity 0.7s;
}
#loading.gone {
  opacity: 0;
  pointer-events: none;
}
`;
