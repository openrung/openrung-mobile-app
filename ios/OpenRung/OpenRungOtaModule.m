#import <React/RCTBridgeModule.h>

// Exposes the Swift runtime class `OpenRungOta` as a classic NativeModule. JavaScript hands over
// the update manifest's `ota` list and reports a healthy start; it never names a bundle to load.
@interface RCT_EXTERN_MODULE(OpenRungOta, NSObject)

RCT_EXTERN_METHOD(offer : (NSString *)offersJson resolver : (RCTPromiseResolveBlock)resolve
                      rejecter : (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(markHealthy : (RCTPromiseResolveBlock)resolve
                      rejecter : (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(setCanaryEnabled : (BOOL)enabled resolver : (RCTPromiseResolveBlock)resolve
                      rejecter : (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(getStatus : (RCTPromiseResolveBlock)resolve
                      rejecter : (RCTPromiseRejectBlock)reject)

@end
