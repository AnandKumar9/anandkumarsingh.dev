---
title: "Xcode's Testing Pipeline"
date: "2026-06-20"
tags: ["xctest", "swift-testing", "xcode", "xctestrun", "xcresult"]
summary: "The testing binaries and artefacts when working with Apple's ecosystem."
icon: icons/xcode-testing.svg
---

Testing is essential, but shouldn't be mystical in any way. Apple does of course document its testing frameworks ([XCTest](https://developer.apple.com/documentation/xctest), [Swift Testing](https://developer.apple.com/documentation/testing/), [XCUIAutomation](https://developer.apple.com/documentation/xcuiautomation)) well but not the things beyond it. To have a meaningful production-grade test pipeline however, you do need to know a few more things about it. 

**XCTest** has been Apple's classical unit testing framework, and **Swift Testing** the newer unit testing framework (introduced in 2024). **XCUIAutomation**, the UI automation testing framework has been around since ~2010 and is still holding strong.

Historically, every testing target got a scheme. And every app scheme's run action could have multiple test targets attached to them. TestPlans were introduced as an improvement to above in 2019. A **.xctestplan** can have multiple test targets in them, with further tests filtered in it through new goodies such as tags (when used with Swift Testing). With test plans, test target stopped having a scheme of their own.

Once you build an app for testing, both the app's testing specific binary and the test cases details are generated. These test cases details are in a file named **.xctestrun** and all of these are by default saved in the derived data folder. Then when the testing is done, the results are saved in a **.xcresult**, this is also what Xcode itself uses to show the test results. While its usually saved in a tmp folder, you can pass a specific argument while running the test to save it elsewhere. 

These results can then be exported to a readable format such as **json** by using **xcresulttool**. These xctesresults are basically what CICD systems such as Jenkins are working with to show the test results.

An **.xctest** by the way is the actual test bundle, its nested deep inside Derived Data along with xctestplan and you typically don't need to interact with it yourself. 

The below diagram should make the relationship clearer.

![](/Apple-Testing-Pipeline.png)
