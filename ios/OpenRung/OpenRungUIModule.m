// SPDX-License-Identifier: GPL-3.0-or-later

#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(OpenRungUI, NSObject)
RCT_EXTERN_METHOD(stage:(NSString *)raw)
RCT_EXTERN_METHOD(markHealthy)
@end
