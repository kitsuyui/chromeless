/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

#import <AppKit/AppKit.h>

// Launch Services delivers web links as Apple events, not command-line arguments.
// Keep profile selection and browser flags in the app's existing launcher.
@interface Launcher : NSObject <NSApplicationDelegate>
@property BOOL receivedURLs;
@end

@implementation Launcher
- (void)launch:(NSArray<NSString *> *)arguments {
    NSURL *script = [NSBundle.mainBundle.executableURL.URLByDeletingLastPathComponent
        URLByAppendingPathComponent:@"chromeless_root_app"];
    NSTask *task = [[NSTask alloc] init];
    task.executableURL = script;
    task.arguments = arguments;
    NSError *error = nil;
    if (![task launchAndReturnError:&error]) {
        [NSApp presentError:error];
    }
}

- (void)openLink:(NSString *)link {
    if (link.length > 16384 || [link containsString:@"\\"] ||
        [link rangeOfCharacterFromSet:NSCharacterSet.whitespaceAndNewlineCharacterSet].location != NSNotFound ||
        [link rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location != NSNotFound) return;
    NSURLComponents *url = [NSURLComponents componentsWithString:link];
    NSString *scheme = url.scheme.lowercaseString;
    if (([scheme isEqual:@"https"] || [scheme isEqual:@"http"]) &&
        url.host.length && !url.user && !url.password) {
        [self launch:@[link]];
    }
}

- (void)application:(NSApplication *)app openURLs:(NSArray<NSURL *> *)urls {
    self.receivedURLs = YES;
    for (NSURL *url in urls) [self openLink:url.absoluteString];
}

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    // The initial openURLs event arrives before didFinishLaunching. Never
    // interpret a URL as a flag or forward arbitrary Launch Services arguments.
    if (!self.receivedURLs) {
        NSMutableArray *options = [NSMutableArray array];
        BOOL suppliedLink = NO;
        NSArray<NSString *> *args = NSProcessInfo.processInfo.arguments;
        for (NSUInteger i = 1; i < args.count; i++) {
            NSString *arg = args[i];
            if ([arg isEqual:@"--remote-debugging-port=0"] || [arg isEqual:@"--restore-last-session"]) {
                [options addObject:arg];
            } else if ([arg containsString:@"://"]) {
                suppliedLink = YES;
                [self openLink:arg];
            }
        }
        if (!suppliedLink) [self launch:options];
    }
    [NSApp performSelector:@selector(terminate:) withObject:nil afterDelay:0.15];
}
@end

int main(void) {
    @autoreleasepool {
        NSApplication *app = NSApplication.sharedApplication;
        Launcher *delegate = [[Launcher alloc] init];
        app.delegate = delegate;
        [app run];
    }
    return 0;
}
