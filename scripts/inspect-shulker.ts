import { shulkerCall, shulkerData } from "../src/lib/shulker.server";
const d = shulkerData<any>(await shulkerCall("list_services", {}));
const list = Array.isArray(d) ? d : Array.isArray(d?.services) ? d.services : [];
console.log("count:", list.length);
for (const s of list) console.log(JSON.stringify(s).slice(0, 400));
