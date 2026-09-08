import { adoptExistingShulkerService } from "../src/lib/shulker-provision.server";

const res = await adoptExistingShulkerService({
  orderId: "1cddcb11-8cd5-44ef-983c-9557316d8551",
  actorId: "system-adopt",
  actorEmail: "admin@hyperhostbe.com",
  serviceId: "41",
});
console.log(JSON.stringify({ ok: res.ok, serviceId: res.serviceId, ip: res.ip, passwordSet: !!res.password, failedStep: res.failedStep, error: res.error, steps: res.steps.map(s => `${s.key}:${s.status}${s.detail ? " (" + s.detail + ")" : ""}`) }, null, 2));
