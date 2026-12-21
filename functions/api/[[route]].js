// Every /api/* request goes to the game server. Static files never reach Functions (see public/_routes.json).
import { handle } from '../../server/app.js';

export const onRequest = (ctx) => handle(ctx.request, ctx.env);
