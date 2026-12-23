#import <Foundation/Foundation.h>
#import <Libbox/Libbox.h>

// Build-only executable used by build-libbox-release.sh. It is linked but never
// run; calling native constructors ensures Libbox's static Go archive and
// resolver references are actually pulled into both Apple slice link checks.
int main(void) {
  @autoreleasepool {
    id<LibboxOpenRungBrokerOperation> operation =
        LibboxNewOpenRungBrokerOperationForIOS(@"link-smoke", @"build");
    [operation close];
    id<LibboxOpenRungBrokerOperation> reactNativeOperation =
        LibboxNewOpenRungBrokerOperationForReactNative(@"link-smoke", @"ios");
    [reactNativeOperation close];
    NSError *engineError = nil;
    id<LibboxOpenRungEngine> engine =
        LibboxNewOpenRungMobileEngineForIOS(@"{}", nil, nil, nil, &engineError);
    (void)LibboxNewOpenRungMobileEngineForAndroid(@"{}", nil, nil, nil, nil, &engineError);
    [engine start:@"https://broker.invalid" country:@"" relayID:@"" error:&engineError];
    [engine pause];
    [engine resume];
    [engine networkChanged:YES fingerprint:@"wifi" dnsServersJSON:@"[]" error:&engineError];
    (void)[engine stateJSON];
    [engine disconnect:&engineError];
    [engine stop:1000 error:&engineError];
    (void)[engine teardownComplete];
  }
  return 0;
}
