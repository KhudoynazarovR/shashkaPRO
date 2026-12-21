'use strict';

// Trusted, bundled artwork; never saved into the mutable shop database.
const lidraughts = Object.freeze({
  id: 'lidraughts-wide-crown-v1',
  name: 'LiDraughts',
  price: 0,
  free: true,
  builtin: true,
  imgs: Object.freeze(require('./public/pieces/lidraughts/images.json'))
});

function get(id) { return id === lidraughts.id ? lidraughts : null; }
function list(custom) { return [lidraughts].concat((custom || []).filter(x => x.id !== lidraughts.id)); }

module.exports = { get, list };
