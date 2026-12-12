import { createApp } from "./app.ts";
import { createUser } from "./user-store.ts";

const app = createApp({ createUser });
const port = 5000;

app.listen(port, "127.0.0.1", () => {
  console.log(`Eventide API running at http://127.0.0.1:${port}`);
});