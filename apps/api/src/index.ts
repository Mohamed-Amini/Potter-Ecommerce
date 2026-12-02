import { app } from './app';
import { env } from './config/env';
import { startExpireOrdersJob } from './jobs/expire-orders.job';

app.listen(env.PORT);

startExpireOrdersJob();

const hostname = app.server?.hostname ?? 'localhost';
const port = app.server?.port ?? env.PORT;
console.log(`Pottery API running at http://${hostname}:${String(port)} (docs at /docs)`);
