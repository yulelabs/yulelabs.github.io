/* Faturas: video chapters and the before/after photo. The page reads fine without this file. */
(function () {
  "use strict";
  var video = document.getElementById("video-completo");
  document.querySelectorAll("[data-seek]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = parseFloat(b.dataset.seek);
      var go = function () { video.currentTime = t; };
      if (video.readyState >= 1) go();
      else {
        video.addEventListener("loadedmetadata", go, { once: true });
        video.preload = "auto";
        video.load();
      }
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
      if (video.getBoundingClientRect().top > window.innerHeight * 0.6) video.scrollIntoView({ block: "center" });
    });
  });
  document.querySelectorAll(".compare input").forEach(function (r) {
    var set = function () { r.parentNode.style.setProperty("--x", r.value + "%"); };
    r.addEventListener("input", set);
    set();
  });
})();
