// Updates that exist only on this site (camera, voice and body controls). They join the game's own list by day.
// To add one: put it at the top of its day. v decides its place in the day (same number = right after that game version).
(function () {
  if (typeof VERSIONS === 'undefined') return;
  const W = 1000, H = 522;
  VERSIONS.push(
    { v: '521', d: '2026-12-22', t: 'Camera throws read your whole arm', img: [['upd/cam-throwtest.webp', 'The throw test: it says what it read', 1000, 562]], items: ['Throws read all your joints together, and the ball goes where you were looking just before you threw.', 'Pump fakes are steadier.', 'Throw test: a button in Throw practice asks for a throw, then tells you what it read. A second camera can help.'] },
    { v: '519', d: '2026-12-21', t: 'The camera setup window', img: [['upd/cam-ready.webp', 'Setup, with a test figure in place of you', W, H]], items: ['The setup shows each move first, then learns yours. It works for left-handers.', 'It works out how high your camera sits, and warns you when the room is too dark.', 'The picture stays on your computer.'] },
    { v: '519', d: '2026-12-21', t: 'Throw with your arm, run by pumping', img: [['upd/cam-arc.webp', 'Throw practice shows the arc and the yards', W, H], ['upd/cam-run.webp', 'Pump your arms to run', W, H]], items: ['A full throw throws the ball. How fast your arm moves sets how far it goes. Stopping short is a pump fake.', 'Pump your arms to run, and stop to plant.', 'Throw practice: an open field with targets, the arc of each ball and a rusher.'] },
    { v: '519', d: '2026-12-21', t: 'Hands and voice', img: [['upd/cam-lights.webp', 'The small camera and head lights during a play', W, 521]], items: ['Squeeze your free hand twice to turn the hand mouse on or off. One squeeze clicks.', 'Between plays: thumb back redoes the play, a finger circle shows the replay.', 'Say a play by name, or hut to snap.'] },
    { v: '519', d: '2026-12-21', t: 'You in the replay, and a second camera', img: [['upd/cam-switch.webp', 'One switch turns the camera on and off', W, H]], items: ['Your own camera picture can show in the corner of replays and saved videos.', 'Add phone links your phone as another camera.', 'One switch in the top bar turns the camera on and off.'] }
  );
})();
