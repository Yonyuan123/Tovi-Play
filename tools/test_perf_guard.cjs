#!/usr/bin/env node
"use strict";
/**
 * Automated unit tests for watch-app/src/common/perfGuard.js
 * Verifies queue capacity limits, priority eviction protection, onDrop notifications, and cancel().
 */
const assert = require("assert");
const path = require("path");

const pgPath = path.resolve(__dirname, "..", "watch-app", "src", "common", "perfGuard.js");

function freshPerfGuard() {
  delete require.cache[require.resolve(pgPath)];
  return require(pgPath);
}

async function runTests() {
  // Test 1: Priority protection on queue overflow (P0 regression test)
  // Fill 2 active slots + 14 queued normal jobs, then enqueue 1 high-priority job.
  // Expected: high-priority job MUST survive & run first; oldest normal job is dropped & gets onDrop().
  {
    const pg = freshPerfGuard();
    pg.syncFlags(true, false); // maxConcurrency() = 2
    const activeDone = [];
    const executed = [];
    const dropped = [];

    // Occupy 2 active slots
    for (let i = 0; i < 2; i++) {
      pg.enqueueNet((done) => {
        activeDone.push(done);
        executed.push("active-" + i);
      }, false, () => dropped.push("active-" + i));
    }
    assert.strictEqual(executed.length, 2, "2 active jobs should start immediately");

    // Fill queue to exact MAX_QUEUE_LEN (14) with low-priority jobs
    for (let i = 0; i < pg.MAX_QUEUE_LEN; i++) {
      pg.enqueueNet((done) => {
        executed.push("low-" + i);
        done();
      }, false, () => dropped.push("low-" + i));
    }
    assert.strictEqual(pg.getQueueLength(), pg.MAX_QUEUE_LEN, "queue should be at capacity 14");
    assert.strictEqual(dropped.length, 0, "no drops yet at exact capacity");

    // Now enqueue 2 high-priority jobs on an already-full queue!
    pg.enqueueNet((done) => {
      executed.push("HIGH-1");
      done();
    }, true, () => dropped.push("HIGH-1"));

    pg.enqueueNet((done) => {
      executed.push("HIGH-2");
      done();
    }, true, () => dropped.push("HIGH-2"));

    assert.strictEqual(pg.getQueueLength(), pg.MAX_QUEUE_LEN, "queue must stay capped at 14");
    assert.deepStrictEqual(dropped, ["low-0", "low-1"], "oldest low-priority jobs must be evicted, NEVER high-priority");

    // Release active slots and let queue drain
    activeDone.forEach((fn) => fn());
    await new Promise((r) => setTimeout(r, 400));

    assert.strictEqual(executed[2], "HIGH-1", "HIGH-1 must execute immediately after active slots free");
    assert.strictEqual(executed[3], "HIGH-2", "HIGH-2 must execute FIFO right after HIGH-1");
    assert.strictEqual(executed.includes("low-0"), false, "dropped low-0 must not run");
    assert.strictEqual(executed.includes("low-1"), false, "dropped low-1 must not run");
    assert.strictEqual(executed.includes("low-2"), true, "surviving low-2 must run");
    console.log("[PASS] Test 1: Priority protection on queue overflow + FIFO order + onDrop");
  }

  // Test 2: All-high-priority overflow evicts oldest high-priority (never newly added)
  {
    const pg = freshPerfGuard();
    pg.syncFlags(true, false);
    const activeDone = [];
    const dropped = [];
    const executed = [];

    for (let i = 0; i < 2; i++) {
      pg.enqueueNet((done) => activeDone.push(done), false);
    }
    for (let i = 0; i < pg.MAX_QUEUE_LEN + 2; i++) {
      pg.enqueueNet((done) => {
        executed.push("P-" + i);
        done();
      }, true, () => dropped.push("P-" + i));
    }
    assert.strictEqual(pg.getQueueLength(), pg.MAX_QUEUE_LEN);
    assert.deepStrictEqual(dropped, ["P-0", "P-1"], "all-priority overflow evicts oldest priority jobs");
    activeDone.forEach((fn) => fn());
    await new Promise((r) => setTimeout(r, 400));
    assert.strictEqual(executed.includes("P-" + (pg.MAX_QUEUE_LEN + 1)), true, "newest high-priority job must survive");
    console.log("[PASS] Test 2: All-priority overflow evicts oldest high-priority & fires onDrop");
  }

  // Test 3: cancel() skips execution without leaking active slot
  {
    const pg = freshPerfGuard();
    pg.syncFlags(true, false);
    const activeDone = [];
    const executed = [];

    for (let i = 0; i < 2; i++) {
      pg.enqueueNet((done) => activeDone.push(done), false);
    }
    const cancelA = pg.enqueueNet((done) => { executed.push("A"); done(); }, false);
    pg.enqueueNet((done) => { executed.push("B"); done(); }, false);
    cancelA();

    activeDone.forEach((fn) => fn());
    await new Promise((r) => setTimeout(r, 200));
    assert.deepStrictEqual(executed, ["B"], "cancelled job A must not run and must not block B");
    console.log("[PASS] Test 3: cancel() skips job cleanly without blocking queue");
  }

  console.log("PERF_GUARD_TESTS_ALL_PASSED");
}

runTests().catch((err) => {
  console.error("PERF_GUARD_TEST_FAILED:", err);
  process.exit(1);
});
