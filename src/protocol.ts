export {}
declare module 'orca' {
  interface PluginRequests {
    'office.read': { output: import('./office').Office }
  }
}
