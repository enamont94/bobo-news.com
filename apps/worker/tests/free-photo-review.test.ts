import assert from "node:assert/strict";
import test from "node:test";
import { freeVisionModels } from "../src/media/free-photo-review";

test("photo fallback permits only free models with explicit image input", () => {
  const eligible = {id:"vision:free",pricing:{prompt:"0",completion:"0"},architecture:{input_modalities:["text","image"],output_modalities:["text"]}};
  assert.deepEqual(freeVisionModels([eligible, {...eligible,id:"paid"}, {...eligible,id:"paid-image:free",pricing:{...eligible.pricing,image:"0.01"}}, {...eligible,id:"paid-text:free",pricing:{prompt:"0.01",completion:"0"}}, {...eligible,id:"text:free",architecture:{input_modalities:["text"],output_modalities:["text"]}}]), ["vision:free"]);
});
