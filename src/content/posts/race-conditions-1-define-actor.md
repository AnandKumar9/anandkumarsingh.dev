---
title: "Race Conditions 1: What is a Race Condition and How Actors Help"
date: "2026-12-10"
tags: ["ios", "concurrency"]
summary: "Simulate a race condition using class, and address it by switching to actor"
icon: icons/race-conditions.svg
---

Concurrency is a vast and admittedly complex topic, and understanding race conditions lie at the core of it. This is the first in a series of three or so posts where we will first see what a race condition is and then look at various ways in which they can be avoided. We'd look at every concept in a ground-up fashion with sample code, and look at their respective trade-offs.

## What is a Race Condition

This [YouTube video](https://www.youtube.com/watch?v=MqnpIwN7dz0) explains the basic idea well (the first minute of it is sufficient). 

Essentially, if there is mutable memory somewhere then with no other checks in place its always possible that 

1. Two different things/threads access it with the intent to modify it in relation to what it previously had (say increment)
1. The way increments work are that you first have to read what is there and then just overwrite with a new value that you ascertain
1. If both the things happen to attempt a read at about the same time (i.e. second thing reads even before first thing has done its write), then both the things will end up overwriting the same value onto the memory. And that will be incorrect, because the expectation is that the memory is incremented by as much as the number of things accessing it (whereas with this, it will be something lesser).

The crucial thing to understand here is that at the lowest level any writes (that are relative to the existing state) are never a one-step process. Its aways a **fetch-modify-write** operation.

## Recreating Race Condition using a Class

We will try something simple. 

First create a class that has an integer property with a starting value of 0 and try to increment the same instance of it from n different threads. If a race condition were to manifest, at the end of those n iterations the property's value will be less than n. (Don't pay heed to things like Sendable etc. below. They are there for a different reason and aren't related to the core concept being discussed here.)

```
nonisolated final class CounterClass: @unchecked Sendable {
    private(set) var value = 0

    func increment(iterationIndex: Int) -> Int {
        value = value + 1
        return value
    }

    func getValue() -> Int {
        value
    }
}
```

Now increment this Counter from multiple threads, using a function such as this. Note that we do have to do this increment for a very high number of times (such as 100,000 below) for it to manifest itself. 

```
func simulatePossibleRaceCondition() async -> String {
    let counter = CounterClass()

    let numberOfIterations = 100_000

    await withTaskGroup(of: Void.self) { group in
        for iteration in 1...numberOfIterations {
            group.addTask {
                _ = await counter.increment(iterationIndex: iteration)
            }
        }
    }

    let finalValue = await counter.getValue()
    let outcome = (finalValue == numberOfIterations) ? "No race condition" : "Race condition"
    
    return "\(outcome) (\(finalValue) / \(numberOfIterations))"
}
```

Call this function from somewhere, and you'd see that the `finalValue` is less than 100,000. That's it, a race condition eventualized here.

## How to avoid Race Condition using Actor

There are many different ways to avoid race conditions. In this post let us look at what is supposedly the simplest one i.e. actors.

[Actor](https://developer.apple.com/documentation/swift/actor) is a (no more) new Swift primitive (like struct, class, etc.) that was first introduced with Swift Concurrency (2019). Its been designed by Apple specifically for avoiding race conditions. The obvious syntactic burden it places on you is that it requires the caller to have asynchronous code while accessing its state.

```
actor CounterActor {
    var value = 0

    func increment(iterationIndex: Int) -> Int {
        value = value + 1
        return value
    }

    func getValue() -> Int {
        value
    }
}

// Hereafter just use the invocation code in previous snippet and replace CounterClass() with CouterActor()
```

With this code the `finalValue` will be exactly 100,000 thereby proving that actors do protect you from race conditions. This is the most basic actor code. The actor internally takes care of enuring only one access to the mutable state happens at a time, with pending accesses waiting their turn. 

There is of course more than one needs to understand about actors and how they fit into the jigsaw of Swift Concurrency but as far as understanding their place in race conditions mitigation mechanisms is concerned, this should do!

## What after this

Well, this is just the beginning. In the next set of posts, we will look at several other ways in which race conditions can be avoided (i.e. some tricks using GCD, locks, mutex, and more) and then try to get a holistic view of all of them together. 

A companion codebase for this series is available in my [GitHub](https://github.com/AnandKumar9/RaceConditions-Apple).
