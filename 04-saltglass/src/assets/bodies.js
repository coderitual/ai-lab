// Who lives in Saltglass, as shapes and cloth: the kinds of figure the crowd is made of, and the two one talks to.

import { M } from './materials.js';

/** The bodies; everyone is one of these in other colours. */
export const BODY = {
  hood: { top: 'coat', head: 'none', tape: '#ffb066', tapeGlow: 1.6 },
  souwester: { top: 'smock', head: 'none', collar: true, skin: '#a87452', girth: 1.08, boots: '#6a5a2a' },
  poncho: { top: 'poncho', head: 'none', tape: '#7df0dc', skin: '#8a5c40' },
  jacket: {
    top: 'jacket',
    head: 'none',
    collar: true,
    bag: '#4a3a2e',
    stripes: true,
    tape: '#7df0dc',
    skin: '#c89a78',
  },
  hedda: { top: 'smock', cloth: M.CLOTH, head: 'none', skin: '#b97f5c', gloves: false, girth: 1.1, tapeGlow: 0 },
  marit: { top: 'smock', cloth: M.CLOTH, head: 'none', skin: '#c39a7c', gloves: '#3a3026', tapeGlow: 0 },
};
/** Colours handed out to them: coats, trousers, hats. */
export const COATS = ['#8a6a2a', '#5a2a24', '#2a3a44', '#5c6a5a', '#3a3036', '#7a7466', '#a05030', '#24484c'],
  LEGS = ['#2a2a30', '#3a342c', '#24303a', '#4a4238'],
  HATS = ['#c89a34', '#8a3a2a', '#2f4a5a', '#5a5a4a'];
