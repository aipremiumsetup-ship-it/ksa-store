/* Backend connection. Both values are public by design (the publishable key only reads the catalogue).
   The live site uses the backend; any other host (the design preview, a local copy) keeps the mock data. */
(function () {
  var LIVE_HOSTS = ["ksa-store.ai-premium-setup.workers.dev", "ksa-enterprises.com", "www.ksa-enterprises.com"];
  var live = LIVE_HOSTS.indexOf(location.hostname) !== -1;
  window.KSA_BACKEND = live
    ? { url: "https://backend-production-6c5b5298.up.railway.app", publishableKey: "pk_f77ab8e93bbe2cb0868eec953a2472b680bbcc9803f9bfadaac299d953701126" }
    : { url: "", publishableKey: "" };
})();
