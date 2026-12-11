---
title: "Race Conditions 2: GCD's Bagful of Tricks"
date: "2026-12-11"
tags: ["ios", "concurrency"]
summary: "Serial queues, Concurrent queues with barrier flags, Dispatch semaphores"
icon: icons/gcd.svg
---

In this part of the Race Condition series we will look at various ways that [Grand Central Dispatch](https://developer.apple.com/documentation/dispatch) (Apple's OG concurrency system) can help us avoid race conditions. 

Dispatch Queues are a concurrency abstraction over threads. You submit some chunks of code (aka tasks) to it, and the dispatch queue takes care of scheduling them in the appropriate thread. There are essentially two kinds of dispatch queues - Serial and Concurrent, and they both give us ways to avoid race conditions.

## Serial Queues

With [serial queues](https://developer.apple.com/documentation/dispatch/dispatch_queue_serial_t), the submitted chunks are executed one at a time. And well, isn't that all we need to make race conditions redundant.

```
nonisolated final class CounterSerialQueue: SwiftPrimitiveConcurrencyTester, @unchecked Sendable {
    private let queue = DispatchQueue(label: "CounterSerialQueueAsync")    
    private var value = 0

    func increment(iterationIndex: Int) async -> Int {
        await withCheckedContinuation { continuation in
            queue.async {
                self.value += 1
                continuation.resume(returning: self.value)
            }
        }
    }

    func getValue() async -> Int {
        await withCheckedContinuation { continuation in
            queue.async {
                continuation.resume(returning: self.value)
            }
        }
    }
}

// Hereafter just use the invocation code in first part and replace CounterClass() with CounterSerialQueue()
```

Turns out it is. If you run this code, you'd see the `finalValue` is indeed 100,000 implying there is no race condition. Yes, as simple as that.

## Concurrent Queues with Barrier Flag

[Concurrent queues](https://developer.apple.com/documentation/dispatch/dispatch_queue_concurrent_t) (as opposed to serial queues) can execute multiple code chunks at a time (it dispatches them to as many different threads as it has to). So just left to it, this will clearly not avoid race conditions. You can try that yourself, in the above code snippet just add a `attributes: .concurrent` where the dispatch queue is created and the same code will result in race condition.

The trick is to use a [barrier flag](https://developer.apple.com/documentation/dispatch/dispatchworkitemflags/barrier). You dispatch the code snippets with a `.async(flags: .barrier){}` instead of plain `.async{}`. The barrier flag guarantees that no two dispatched snippets execute simultaneously.

```
nonisolated final class CounterConcurrentQueueBarrierFlag: SwiftPrimitiveConcurrencyTester, @unchecked Sendable {
    private let queue = DispatchQueue(label: "CounterDispatchBarrier", attributes: .concurrent)
    private var value = 0

    func increment(iterationIndex: Int) async -> Int {
        await withCheckedContinuation { continuation in
            queue.async(flags: .barrier) {
                self.value += 1
                continuation.resume(returning: self.value)
            }
        }
    }

    func getValue() async -> Int {
        await withCheckedContinuation { continuation in
            queue.async {
                continuation.resume(returning: self.value)
            }
        }
    }
}
```

So in effect this reduces a concurrent queue to be like a serial queue. You might ask what's the difference then - its that with this you can still choose to dispatch only some chunks with a barrier flag.

Note how `getValue` above did not use a barrier flag unlike `increment()`. That is because multiple reads can safely be concurrent if its guranteed that no other write might happen then (and that is indeed guranteed because of the barrier flag used during writes). 

## Dispatch Semaphores

A [dispatch semaphore](https://developer.apple.com/documentation/dispatch/dispatchsemaphore) is something that can add guards across a code chunk such that it can run only when the semaphore is not at its pre-set count-based capacity. By setting this capacity to just 1, you achieve the desired effect of not allowing multiple instances of a code to run concurrently and hance avoiding race conditions. The specific semaphore methods to work with are `wait()` and `signal()`, the former indicates that a chunk wants to run if the semaphore has availability and the latter indicates to the semaphore that the chunk is done running and the semaphore can be be freed up.

```
nonisolated final class CounterDispatchSemaphore: SwiftPrimitiveConcurrencyTester, @unchecked Sendable {
    private let semaphore = DispatchSemaphore(value: 1)
    private var value = 0

    func increment(iterationIndex: Int) -> Int {
        semaphore.wait()
        defer { semaphore.signal() }

        value += 1
        return value
    }

    func getValue() -> Int {
        semaphore.wait()
        defer { semaphore.signal() }

        return value
    }
}
```

If you run this, you'd once again see that there is no race condition. 

The great thing about dispatch semaphores is that it can control access to a resource even when they are accessed from mulltiple dispatch queues.

## Conclusion

Serial queues are not too configurable but appealingly simple in conception. Concurrent queues with barrier flags are particularly efficient when lot more reads are needed than writes. Dispatch semaphores can work even across multiple dispatch queues.

There is still a catch though with the first two ways. They need you to use dispatch queues alone for accessing your mutable resource. You may not always have that luxury. In the next part, we will look at lower level primitives such as lock and mutex.

A companion codebase for this series is available in my [GitHub](https://github.com/AnandKumar9/RaceConditions-Apple).
