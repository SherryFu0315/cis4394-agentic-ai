// Final state of the showcase (after peer review closed): nothing is collected any more.
// The page shows the booths, the pitches and the links, and keeps visited stamps in the visitor's own browser.
// To bring reviews back, restore the database block below and set SHOWCASE_REVIEWS.open to true.
window.SHOWCASE_PRESENCE = null;
// window.SHOWCASE_PRESENCE = {
//   databaseURL: "https://cis4394-showcase-default-rtdb.firebaseio.com",
//   projectId: "cis4394-showcase"
// };

// Peer reviews are closed: the Rate buttons and review counts are hidden.
window.SHOWCASE_REVIEWS = { open: false, target: 'all' };

// Interest log is off.
window.SHOWCASE_TRACK = false;
