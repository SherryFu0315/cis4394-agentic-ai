// Live crowd counts and peer reviews run on the Firebase Realtime Database of the project
// cis4394-showcase (created Dec 1, 2026; rules in showcase_build/README.md). The database SDK
// needs only the database URL; access is governed by the published rules, not by this file.
// Set this to null and deploy again to switch the counts and the Rate buttons off.
window.SHOWCASE_PRESENCE = {
  databaseURL: "https://cis4394-showcase-default-rtdb.firebaseio.com",
  projectId: "cis4394-showcase"
};

// Peer reviews. open: false hides the Rate buttons even when Firebase is configured.
// target: 'all' means every live agent in the student's own section; a number means at least that many.
window.SHOWCASE_REVIEWS = { open: true, target: 'all' };

// Interest log. true writes one record per booth open, rate press, QR, copy link, Surprise me and
// mouse dwell (1.5 s or more on a card) to /clicks/<tab id>/, in order, with the reviewer's own booth id
// when they have picked their name. Nothing is read back by the page. false switches it off.
window.SHOWCASE_TRACK = true;
