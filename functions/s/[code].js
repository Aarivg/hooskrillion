// Share links (/s/14-5432110): a page whose link preview shows the day and score, then sends people to the game.
import { pages } from '../../server/app.js';

export const onRequestGet = (ctx) => pages(ctx.request, ctx.env);
