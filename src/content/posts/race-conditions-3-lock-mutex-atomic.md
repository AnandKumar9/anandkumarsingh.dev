---
title: "Race Conditions 3: Locks, Mutex, and Atomic"
date: "2026-12-12"
tags: ["ios", "concurrency"]
summary: "Explore low-level synchronization primitives that work closer to the hardware"
icon: icons/locks.svg
---

In this part, we will look at something lower level that is locks. The basic idea of avoiding race conditions is same across all mechanisms, you somehow need to put a lock that disallows any other thread from accessing the mutable state while one thread is already accessing it. These methods make the idea more explicit.

## NSLock and OSAllocatedUnfairLock

[NSLock](https://developer.apple.com/documentation/foundation/nslock) is the more classic way of using locks. The idea is pretty simple, you put in a lock using `lock()`, do the work you need to do, and once done disengage the lock using `unlock()`.

``` 
nonisolated final class CounterNSLock: @unchecked Sendable, SwiftPrimitiveConcurrencyTester {
    private var value = 0
    private let lock = NSLock()

    func increment(iterationIndex: Int) -> Int {
        lock.lock()
        value += 1
        let incrementedValue = value
        lock.unlock()
        
        return incrementedValue
    }
    
    func getValue() -> Int {
        lock.lock()
        defer { lock.unlock() }

        return value
    }
}
```

[OSAllocatedUnfairLock](https://developer.apple.com/documentation/os/osallocatedunfairlock) is similar but newer. With it, the state is a part of the lock itself and you need not declare it separately. Also an explicit lock or unlock is not needed as a single closure itself is enough.

```
nonisolated final class CounterOSAllocatedUnfairLock: SwiftPrimitiveConcurrencyTester {
    private let lock = OSAllocatedUnfairLock(initialState: 0)

    func increment(iterationIndex: Int) -> Int {
        lock.withLock { value in
            value += 1
            return value
        }
    }

    func getValue() -> Int {
        lock.withLock { $0 }
    }
}
```

> The reason it is called OSAllocatedUnfairLock is that waiting threads are not guaranteed to acquire the lock in the order in which they requested it. This unfairness can improve performance by allowing more efficient thread scheduling

## Mutex

[Mutex](https://developer.apple.com/documentation/synchronization/mutex) (~Mutual Exclusion Lock) is very much like OSAllocatedUnfairLock.

```
nonisolated final class CounterMutex: SwiftPrimitiveConcurrencyTester {
    
    private let mutexLock = Mutex(0)

    func increment(iterationIndex: Int) -> Int {
        mutexLock.withLock { value in
            value += 1
            return value
        }
    }

    func getValue() -> Int {
        mutexLock.withLock { $0 }
    }
}
```

The difference mainly lies in two aspects.

 One is that OSAllocatedUnfairLock is copyable, whereas Mutex is not. What it means is that you can do a  `lock1 = lock2` with the former but not with the latter. It doesn't matter much, the only hypothetical thing here is that if you were to start copying locks will-nilly and pass it around then it may not be apparent in various parts of the codebase that all these lock variables are basically the same lock. Really, to me this in particular is a hypothetical limitation.

The more meaningful differene is that Mutex being introduced with Swift 6, offers better when ownership and isolation checks when non-Sendable values enter or leave the protected state. It does not simply rely on the protected state conforming to `Sendable` alone.

> A USP for locks/mutex is that they do not require await able/asynchronous code at callsite. But it doesn't mean they will not block the thread while they do their work.

## Atomic

[Atomic](https://developer.apple.com/documentation/synchronization/atomic) is even more low level, its API is similar. Its USP however is that like Swift Concurrency tasks, it can free up the thread for other things while the atomic does its work (that is not something that locks and mutex allow). The term for this thing is **lock-free progress**.

```
nonisolated final class CounterAtomic: SwiftPrimitiveConcurrencyTester {
    private let counter = Atomic<Int>(0)

    func increment(iterationIndex: Int) -> Int {
        counter.wrappingAdd(1, ordering: .relaxed).newValue
    }

    func getValue() -> Int {
        counter.load(ordering: .relaxed)
    }
}
```

## Conclusion

Locks, Mutex, and Atomic can look easy enough and they work well. They are lower level primitives though, and have more undocumented behavior. In general, its better to work with higher level constructs such as actors and GCD if they do the job. The flip side however is that being lower level primitives, they will usually be faster and result in better performance. That matters when the codebase really needs a very high degree of concurrency.

A companion codebase for this series is available in my [GitHub](https://github.com/AnandKumar9/RaceConditions-Apple).
