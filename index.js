/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { startOtaUpdates } from './src/state/otaUpdateHost';

startOtaUpdates();

AppRegistry.registerComponent(appName, () => App);
