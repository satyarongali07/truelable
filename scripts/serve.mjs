import { createAppServer } from './local-server.mjs';

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';

const server = createAppServer();
server.listen(PORT, HOST, () => {
  console.log(`TrueLabel full-stack server listening at http://${HOST}:${PORT}/`);
});
