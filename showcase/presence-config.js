// Live crowd counts and peer reviews need a free Firebase Realtime Database. Paste the web-app
// config object from the Firebase console here (see showcase_build/README.md). While this is
// null, the page works normally and hides the counts and the Rate buttons.
window.SHOWCASE_PRESENCE = null;

// Peer reviews. open: false hides the Rate buttons even when Firebase is configured.
// target: how many reviews each student is asked to complete.
window.SHOWCASE_REVIEWS = { open: true, target: 5 };
