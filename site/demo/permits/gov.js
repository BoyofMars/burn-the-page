// Shared chrome for the fictional Westmarch DPRP portal: header, mega-nav,
// footer, cookie bar, chat bubble and the survey pop-up every gov site has.
(function () {
  const $ = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content;
  };

  document.body.prepend(
    $(`
<div class="ribbon">FICTIONAL DEMO SITE for Burn the Page — not a real government agency</div>
<div class="official">An official website of the State of Westmarch (fictional). <button type="button">Here's how you know ▾</button></div>
<div class="svc-alert"><b>Service alert:</b> Online payments will be unavailable Sunday 21 December, 2:00–6:00 AM, for scheduled maintenance. Offices are closed 25–26 December.</div>
<header class="top">
  <div class="seal" aria-hidden="true"></div>
  <div class="agency"><b>Westmarch DPRP</b><span>Department of Public Records &amp; Permits · Serving residents since 1887</span></div>
  <div class="top-tools">
    <input type="search" placeholder="Search westmarch.example.gov" aria-label="Search the site">
    <button type="button">Search</button>
    <select aria-label="Language"><option>English</option><option>Español</option><option>Français</option><option>Tiếng Việt</option><option>中文</option></select>
    <span class="textsize">Text size <button type="button">A</button><button type="button">A+</button><button type="button">A++</button></span>
    <button type="button">Sign in to MyWestmarch</button>
  </div>
</header>
<nav class="mega" aria-label="Main">
  <a href="index.html">Home</a><a href="#">Permits &amp; Licences</a><a href="#">Vehicles &amp; Parking</a><a href="#">Records &amp; Certificates</a>
  <a href="#">Property &amp; Land</a><a href="#">Business</a><a href="#">Elections</a><a href="#">Forms Library</a><a href="#">About the Department</a><a href="#">Contact</a>
</nav>`),
  );

  document.body.append(
    $(`
<footer class="foot">
  <div class="cols">
    <div><b>Services</b><a href="#">All services A–Z</a><a href="#">Forms library</a><a href="#">Fees &amp; charges</a><a href="#">Processing times</a><a href="#">Appointments</a><a href="#">Office locations</a></div>
    <div><b>About</b><a href="#">Our mission</a><a href="#">Leadership</a><a href="#">Annual reports</a><a href="#">Budget &amp; spending</a><a href="#">Careers</a><a href="#">Press releases</a></div>
    <div><b>Legal</b><a href="#">Privacy notice</a><a href="#">Terms of use</a><a href="#">Accessibility statement</a><a href="#">Freedom of information</a><a href="#">Cookie policy</a><a href="#">Disclaimer</a></div>
    <div><b>Connect</b><a href="#">Contact us</a><a href="#">Complaints</a><a href="#">Feedback</a><a href="#">Email updates</a><a href="#">Facebook</a><a href="#">X</a><a href="#">YouTube</a></div>
  </div>
  <p>© 2026 State of Westmarch (fictional). Westmarch DPRP, 1 Civic Plaza, Westmarch City. This site is a demo for Burn the Page and is not affiliated with any real agency.</p>
</footer>
<button type="button" class="chat">💬 Ask Wes, our virtual assistant</button>
<div class="cookie" id="cookie" aria-label="Cookie consent">
  <p>🍪 We use cookies and similar technologies to improve services, measure usage and remember your preferences. See our cookie policy.</p>
  <button type="button" id="cookie-ok">Accept all cookies</button><button type="button" id="cookie-no">Reject non-essential</button><button type="button">Cookie settings</button>
</div>
<div class="survey-back" id="survey">
  <div class="survey" role="dialog" aria-modal="true" aria-labelledby="survey-h">
    <h2 id="survey-h">Help us improve! Take our 2-minute survey</h2>
    <p>How would you rate your experience with our website today?</p>
    <div class="radios" role="radiogroup" aria-label="Rating">
      <label><input type="radio" name="rate" value="5"> Excellent</label>
      <label><input type="radio" name="rate" value="3"> Okay</label>
      <label><input type="radio" name="rate" value="1"> Poor</label>
    </div>
    <label>Anything else? <textarea name="survey-comments"></textarea></label>
    <div class="row"><button type="button" id="survey-no">No thanks</button><button type="button" id="survey-later">Remind me later</button><button type="button" id="survey-go">Start survey</button></div>
  </div>
</div>`),
  );

  const hide = (id) => () => document.getElementById(id)?.remove();
  document.getElementById("cookie-ok").addEventListener("click", hide("cookie"));
  document.getElementById("cookie-no").addEventListener("click", hide("cookie"));
  for (const id of ["survey-no", "survey-later", "survey-go"]) {
    document.getElementById(id).addEventListener("click", () => document.getElementById("survey").classList.remove("on"));
  }
  setTimeout(() => document.getElementById("survey")?.classList.add("on"), 1200);
  document.querySelector(".chat").addEventListener("click", () => alert("Wes is busy helping other residents. Your position in the queue: 14."));
})();
