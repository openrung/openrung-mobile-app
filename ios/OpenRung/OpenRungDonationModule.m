// SPDX-License-Identifier: GPL-3.0-or-later

#import <PassKit/PassKit.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTViewManager.h>

// Exposes the Swift OpenRungDonationModule as the iOS-only NativeModule "OpenRungDonation"
// (contract §3).
@interface RCT_EXTERN_MODULE(OpenRungDonation, NSObject)

RCT_EXTERN_METHOD(canDonate : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(donate : (nonnull NSNumber *)dollars label : (NSString *)label
                      resolver : (RCTPromiseResolveBlock)resolve
                      rejecter : (RCTPromiseRejectBlock)reject)

@end

// Apple's own "Donate with Apple Pay" button; Apple allows no other for Apple Pay. In Objective-C
// because Swift may not see RCTViewManager (OpenRungBrokerModule+Invalidating.m explains).
@interface OpenRungDonateButton : PKPaymentButton
@property (nonatomic, copy) RCTBubblingEventBlock onPress;
@end

@implementation OpenRungDonateButton

- (void)pressed
{
  if (self.onPress) {
    self.onPress(@{});
  }
}

@end

@interface OpenRungDonateButtonManager : RCTViewManager
@end

@implementation OpenRungDonateButtonManager

RCT_EXPORT_MODULE(OpenRungDonateButton)
RCT_EXPORT_VIEW_PROPERTY(onPress, RCTBubblingEventBlock)
RCT_EXPORT_VIEW_PROPERTY(cornerRadius, CGFloat)

- (UIView *)view
{
  OpenRungDonateButton *button =
      [[OpenRungDonateButton alloc] initWithPaymentButtonType:PKPaymentButtonTypeDonate
                                          paymentButtonStyle:PKPaymentButtonStyleWhite];
  [button addTarget:button action:@selector(pressed) forControlEvents:UIControlEventTouchUpInside];
  return button;
}

@end
