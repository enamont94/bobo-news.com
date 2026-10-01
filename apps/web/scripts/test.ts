import { callWorker } from "../src/lib/server/worker-api.ts"; callWorker("/articles?limit=500&summary=1").then(r => console.log(Object.keys(r.data || {}), Array.isArray(r.data)))
