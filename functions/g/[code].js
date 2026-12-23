// Group invite links (/g/ABC234): a page whose link preview names the group, then opens the game with a join prompt.
import { pages } from '../../server/app.js';

export const onRequestGet = (ctx) => pages(ctx.request, ctx.env);
