self.__SERVER_FILES_MANIFEST={
  "version": 1,
  "config": {
    "env": {},
    "webpack": null,
    "typescript": {
      "ignoreBuildErrors": false
    },
    "typedRoutes": false,
    "distDir": ".next",
    "cleanDistDir": true,
    "assetPrefix": "",
    "cacheMaxMemorySize": 52428800,
    "configOrigin": "next.config.ts",
    "useFileSystemPublicRoutes": true,
    "generateEtags": true,
    "pageExtensions": [
      "tsx",
      "ts",
      "jsx",
      "js"
    ],
    "instrumentationClientInject": [],
    "poweredByHeader": true,
    "compress": true,
    "images": {
      "deviceSizes": [
        640,
        750,
        828,
        1080,
        1200,
        1920,
        2048,
        3840
      ],
      "imageSizes": [
        32,
        48,
        64,
        96,
        128,
        256,
        384
      ],
      "path": "/_next/image",
      "loader": "default",
      "loaderFile": "",
      "domains": [],
      "disableStaticImages": false,
      "minimumCacheTTL": 14400,
      "formats": [
        "image/webp"
      ],
      "maximumRedirects": 3,
      "maximumResponseBody": 50000000,
      "dangerouslyAllowLocalIP": false,
      "dangerouslyAllowSVG": false,
      "contentSecurityPolicy": "script-src 'none'; frame-src 'none'; sandbox;",
      "contentDispositionType": "attachment",
      "localPatterns": [
        {
          "pathname": "**",
          "search": ""
        }
      ],
      "remotePatterns": [],
      "qualities": [
        75
      ],
      "unoptimized": false,
      "customCacheHandler": false
    },
    "devIndicators": {
      "position": "bottom-left"
    },
    "onDemandEntries": {
      "maxInactiveAge": 60000,
      "pagesBufferLength": 5
    },
    "basePath": "",
    "sassOptions": {},
    "trailingSlash": false,
    "i18n": null,
    "productionBrowserSourceMaps": false,
    "excludeDefaultMomentLocales": true,
    "reactProductionProfiling": false,
    "reactStrictMode": null,
    "reactMaxHeadersLength": 6000,
    "httpAgentOptions": {
      "keepAlive": true
    },
    "logging": {
      "serverFunctions": true,
      "browserToTerminal": "warn"
    },
    "compiler": {},
    "expireTime": 31536000,
    "staticPageGenerationTimeout": 60,
    "modularizeImports": {
      "@mui/icons-material": {
        "transform": "@mui/icons-material/{{member}}"
      },
      "lodash": {
        "transform": "lodash/{{member}}"
      }
    },
    "outputFileTracingRoot": "/home/user/cyberdrill",
    "enablePrerenderSourceMaps": true,
    "cacheComponents": true,
    "cacheLife": {
      "default": {
        "stale": 300,
        "revalidate": 900,
        "expire": 4294967294
      },
      "seconds": {
        "stale": 30,
        "revalidate": 1,
        "expire": 60
      },
      "minutes": {
        "stale": 300,
        "revalidate": 60,
        "expire": 3600
      },
      "hours": {
        "stale": 300,
        "revalidate": 3600,
        "expire": 86400
      },
      "days": {
        "stale": 300,
        "revalidate": 86400,
        "expire": 604800
      },
      "weeks": {
        "stale": 300,
        "revalidate": 604800,
        "expire": 2592000
      },
      "max": {
        "stale": 300,
        "revalidate": 2592000,
        "expire": 31536000
      }
    },
    "cacheHandlers": {},
    "deprecated": {},
    "experimental": {
      "agentUpgrade": "security",
      "agentFeedback": true,
      "coldCacheBadge": false,
      "collapseAdapterRoutes": true,
      "devValidationWorker": true,
      "useSkewCookie": false,
      "cssChunking": true,
      "multiZoneDraftMode": false,
      "appNavFailHandling": false,
      "parallelRouteMetadata": false,
      "prerenderEarlyExit": true,
      "serverMinification": true,
      "linkNoTouchStart": false,
      "caseSensitiveRoutes": false,
      "cachedNavigations": true,
      "dynamicOnHover": false,
      "reactBrowserBailout": true,
      "useOffline": false,
      "varyParams": true,
      "optimisticRouting": true,
      "concurrentRouterQueue": false,
      "instrumentationClientRouterTransitionEvents": false,
      "prefetchInlining": {
        "maxSize": 2048,
        "maxBundleSize": 10240
      },
      "preloadEntriesOnStart": true,
      "clientRouterFilter": true,
      "clientRouterFilterRedirects": false,
      "fetchCacheKeyPrefix": "",
      "proxyPrefetch": "flexible",
      "optimisticClientCache": true,
      "manualClientBasePath": false,
      "cpus": 3,
      "memoryBasedWorkersCount": false,
      "imgOptConcurrency": null,
      "imgOptOperationCache": null,
      "imgOptTimeoutInSeconds": 7,
      "imgOptMaxInputPixels": 268402689,
      "imgOptSequentialRead": null,
      "imgOptMozjpeg": true,
      "isrFlushToDisk": true,
      "workerThreads": false,
      "optimizeCss": false,
      "nextScriptWorkers": false,
      "scrollRestoration": false,
      "externalDir": false,
      "devMemoryThresholdRestart": true,
      "disableOptimizedLoading": false,
      "gzipSize": true,
      "craCompat": false,
      "esmExternals": true,
      "fullySpecified": false,
      "swcTraceProfiling": false,
      "forceSwcTransforms": false,
      "requestInsights": false,
      "largePageDataBytes": 128000,
      "typedEnv": false,
      "parallelServerCompiles": false,
      "parallelServerBuildTraces": false,
      "ppr": false,
      "authInterrupts": false,
      "webpackMemoryOptimizations": false,
      "optimizeServerReact": true,
      "strictRouteTypes": false,
      "useTypeScriptCli": true,
      "removeUncaughtErrorAndRejectionListeners": false,
      "validateRSCRequestHeaders": true,
      "staleTimes": {
        "dynamic": 0,
        "static": 300
      },
      "reactDebugChannel": true,
      "serverComponentsHmrCache": true,
      "serverComponentsHmrCancellation": false,
      "staticGenerationMaxConcurrency": 8,
      "staticGenerationMinPagesPerWorker": 25,
      "transitionIndicator": false,
      "gestureTransition": false,
      "inlineCss": false,
      "useCache": true,
      "useCacheStaticRootParamTracking": false,
      "globalNotFound": false,
      "explicitParallelRouteChildren": true,
      "strictRouteMatching": true,
      "browserDebugInfoInTerminal": "warn",
      "lockDistDir": true,
      "disableResumeDataCacheCompression": false,
      "proxyClientMaxBodySize": 10485760,
      "hideLogsAfterAbort": false,
      "mcpServer": true,
      "exposeRuntimeErrorsToHMR": false,
      "turbopackFileSystemCacheForDev": true,
      "turbopackFileSystemCacheForBuild": true,
      "turbopackStaleOutputMaxAge": 604800000,
      "turbopackInferModuleSideEffects": true,
      "turbopackPluginRuntimeStrategy": "childProcesses",
      "turbopackSharedRuntime": true,
      "turbopackMemoryEvictionMode": "auto",
      "optimizePackageImports": [
        "lucide-react",
        "date-fns",
        "lodash-es",
        "ramda",
        "antd",
        "react-bootstrap",
        "ahooks",
        "@ant-design/icons",
        "@headlessui/react",
        "@headlessui-float/react",
        "@heroicons/react/20/solid",
        "@heroicons/react/24/solid",
        "@heroicons/react/24/outline",
        "@visx/visx",
        "@tremor/react",
        "rxjs",
        "@mui/material",
        "@mui/icons-material",
        "recharts",
        "react-use",
        "effect",
        "@effect/schema",
        "@effect/platform",
        "@effect/platform-node",
        "@effect/platform-browser",
        "@effect/platform-bun",
        "@effect/sql",
        "@effect/sql-mssql",
        "@effect/sql-mysql2",
        "@effect/sql-pg",
        "@effect/sql-sqlite-node",
        "@effect/sql-sqlite-bun",
        "@effect/sql-sqlite-wasm",
        "@effect/sql-sqlite-react-native",
        "@effect/rpc",
        "@effect/rpc-http",
        "@effect/typeclass",
        "@effect/experimental",
        "@effect/opentelemetry",
        "@material-ui/core",
        "@material-ui/icons",
        "@tabler/icons-react",
        "mui-core",
        "react-icons/ai",
        "react-icons/bi",
        "react-icons/bs",
        "react-icons/cg",
        "react-icons/ci",
        "react-icons/di",
        "react-icons/fa",
        "react-icons/fa6",
        "react-icons/fc",
        "react-icons/fi",
        "react-icons/gi",
        "react-icons/go",
        "react-icons/gr",
        "react-icons/hi",
        "react-icons/hi2",
        "react-icons/im",
        "react-icons/io",
        "react-icons/io5",
        "react-icons/lia",
        "react-icons/lib",
        "react-icons/lu",
        "react-icons/md",
        "react-icons/pi",
        "react-icons/ri",
        "react-icons/rx",
        "react-icons/si",
        "react-icons/sl",
        "react-icons/tb",
        "react-icons/tfi",
        "react-icons/ti",
        "react-icons/vsc",
        "react-icons/wi"
      ],
      "cacheComponents": true,
      "useCacheTimeout": 54,
      "instantInsights": {
        "validationLevel": "warning"
      },
      "trustHostHeader": false,
      "isExperimentalCompile": false
    },
    "htmlLimitedBots": "[\\w-]+-Google|Google-[\\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight",
    "bundlePagesRouterDependencies": false,
    "configFileName": "next.config.ts",
    "partialPrefetching": true,
    "turbopack": {
      "rules": {
        "*.css": {
          "loaders": [
            "@tailwindcss/turbopack"
          ],
          "as": "*.css"
        }
      },
      "root": "/home/user/cyberdrill"
    },
    "repoRoot": "/home/user/cyberdrill",
    "distDirRoot": ".next",
    "_originalRedirects": [
      {
        "source": "/path",
        "has": [
          {
            "type": "query",
            "key": "phase"
          }
        ],
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/windows-administration/build-a-windows-server",
        "destination": "/path/windows-administration/windows-server-infrastructure/windows-server-deployment/build-a-windows-server",
        "permanent": false
      },
      {
        "source": "/path/windows-administration/build-a-windows-server/:path*",
        "destination": "/path/windows-administration/windows-server-infrastructure/windows-server-deployment/build-a-windows-server",
        "permanent": false
      },
      {
        "source": "/path/windows-foundations",
        "destination": "/path/windows-administration?phase=windows-foundations",
        "permanent": false
      },
      {
        "source": "/path/windows-foundations/:path*",
        "destination": "/path/windows-administration/windows-foundations/:path*",
        "permanent": false
      },
      {
        "source": "/path/core-systems-administration",
        "destination": "/path/windows-administration?phase=core-systems-administration",
        "permanent": false
      },
      {
        "source": "/path/core-systems-administration/:path*",
        "destination": "/path/windows-administration/core-systems-administration/:path*",
        "permanent": false
      },
      {
        "source": "/path/windows-server-infrastructure",
        "destination": "/path/windows-administration?phase=windows-server-infrastructure",
        "permanent": false
      },
      {
        "source": "/path/windows-server-infrastructure/:path*",
        "destination": "/path/windows-administration/windows-server-infrastructure/:path*",
        "permanent": false
      },
      {
        "source": "/path/enterprise-infrastructure",
        "destination": "/path/windows-administration?phase=enterprise-infrastructure",
        "permanent": false
      },
      {
        "source": "/path/enterprise-infrastructure/:path*",
        "destination": "/path/windows-administration/enterprise-infrastructure/:path*",
        "permanent": false
      },
      {
        "source": "/path/windows-security-administration",
        "destination": "/path/windows-administration?phase=windows-security-administration",
        "permanent": false
      },
      {
        "source": "/path/windows-security-administration/:path*",
        "destination": "/path/windows-administration/windows-security-administration/:path*",
        "permanent": false
      },
      {
        "source": "/path/cloud-and-hybrid-administration",
        "destination": "/path/windows-administration?phase=cloud-and-hybrid-administration",
        "permanent": false
      },
      {
        "source": "/path/cloud-and-hybrid-administration/:path*",
        "destination": "/path/windows-administration/cloud-and-hybrid-administration/:path*",
        "permanent": false
      },
      {
        "source": "/path/monitoring-and-advanced-troubleshooting",
        "destination": "/path/windows-administration?phase=monitoring-and-advanced-troubleshooting",
        "permanent": false
      },
      {
        "source": "/path/monitoring-and-advanced-troubleshooting/:path*",
        "destination": "/path/windows-administration/monitoring-and-advanced-troubleshooting/:path*",
        "permanent": false
      },
      {
        "source": "/path/professional-it-operations",
        "destination": "/path/windows-administration?phase=professional-it-operations",
        "permanent": false
      },
      {
        "source": "/path/professional-it-operations/:path*",
        "destination": "/path/windows-administration/professional-it-operations/:path*",
        "permanent": false
      },
      {
        "source": "/path/networking-foundations",
        "destination": "/path/network-engineering?phase=networking-foundations",
        "permanent": false
      },
      {
        "source": "/path/networking-foundations/:path*",
        "destination": "/path/network-engineering/networking-foundations/:path*",
        "permanent": false
      },
      {
        "source": "/path/network-services",
        "destination": "/path/network-engineering?phase=network-services",
        "permanent": false
      },
      {
        "source": "/path/network-services/:path*",
        "destination": "/path/network-engineering/network-services/:path*",
        "permanent": false
      },
      {
        "source": "/path/switching",
        "destination": "/path/network-engineering?phase=switching",
        "permanent": false
      },
      {
        "source": "/path/switching/:path*",
        "destination": "/path/network-engineering/switching/:path*",
        "permanent": false
      },
      {
        "source": "/path/routing",
        "destination": "/path/network-engineering?phase=routing",
        "permanent": false
      },
      {
        "source": "/path/routing/:path*",
        "destination": "/path/network-engineering/routing/:path*",
        "permanent": false
      },
      {
        "source": "/path/wireless-networking",
        "destination": "/path/network-engineering?phase=wireless-networking",
        "permanent": false
      },
      {
        "source": "/path/wireless-networking/:path*",
        "destination": "/path/network-engineering/wireless-networking/:path*",
        "permanent": false
      },
      {
        "source": "/path/network-security",
        "destination": "/path/network-engineering?phase=network-security",
        "permanent": false
      },
      {
        "source": "/path/network-security/:path*",
        "destination": "/path/network-engineering/network-security/:path*",
        "permanent": false
      },
      {
        "source": "/path/wan-data-center-and-cloud",
        "destination": "/path/network-engineering?phase=wan-data-center-and-cloud",
        "permanent": false
      },
      {
        "source": "/path/wan-data-center-and-cloud/:path*",
        "destination": "/path/network-engineering/wan-data-center-and-cloud/:path*",
        "permanent": false
      },
      {
        "source": "/path/operations-troubleshooting-and-automation",
        "destination": "/path/network-engineering?phase=operations-troubleshooting-and-automation",
        "permanent": false
      },
      {
        "source": "/path/operations-troubleshooting-and-automation/:path*",
        "destination": "/path/network-engineering/operations-troubleshooting-and-automation/:path*",
        "permanent": false
      },
      {
        "source": "/path/linux-foundations",
        "destination": "/path/linux-administration?phase=linux-foundations",
        "permanent": false
      },
      {
        "source": "/path/linux-foundations/:path*",
        "destination": "/path/linux-administration/linux-foundations/:path*",
        "permanent": false
      },
      {
        "source": "/path/linux-users-permissions-and-core-administration",
        "destination": "/path/linux-administration?phase=linux-users-permissions-and-core-administration",
        "permanent": false
      },
      {
        "source": "/path/linux-users-permissions-and-core-administration/:path*",
        "destination": "/path/linux-administration/linux-users-permissions-and-core-administration/:path*",
        "permanent": false
      },
      {
        "source": "/path/linux-storage-boot-and-hardware",
        "destination": "/path/linux-administration?phase=linux-storage-boot-and-hardware",
        "permanent": false
      },
      {
        "source": "/path/linux-storage-boot-and-hardware/:path*",
        "destination": "/path/linux-administration/linux-storage-boot-and-hardware/:path*",
        "permanent": false
      },
      {
        "source": "/path/linux-networking-and-services",
        "destination": "/path/linux-administration?phase=linux-networking-and-services",
        "permanent": false
      },
      {
        "source": "/path/linux-networking-and-services/:path*",
        "destination": "/path/linux-administration/linux-networking-and-services/:path*",
        "permanent": false
      },
      {
        "source": "/path/linux-security-and-hardening",
        "destination": "/path/linux-administration?phase=linux-security-and-hardening",
        "permanent": false
      },
      {
        "source": "/path/linux-security-and-hardening/:path*",
        "destination": "/path/linux-administration/linux-security-and-hardening/:path*",
        "permanent": false
      },
      {
        "source": "/path/linux-shell-scripting-and-automation",
        "destination": "/path/linux-administration?phase=linux-shell-scripting-and-automation",
        "permanent": false
      },
      {
        "source": "/path/linux-shell-scripting-and-automation/:path*",
        "destination": "/path/linux-administration/linux-shell-scripting-and-automation/:path*",
        "permanent": false
      },
      {
        "source": "/path/linux-enterprise-services-containers-and-cloud",
        "destination": "/path/linux-administration?phase=linux-enterprise-services-containers-and-cloud",
        "permanent": false
      },
      {
        "source": "/path/linux-enterprise-services-containers-and-cloud/:path*",
        "destination": "/path/linux-administration/linux-enterprise-services-containers-and-cloud/:path*",
        "permanent": false
      },
      {
        "source": "/path/linux-monitoring-troubleshooting-and-operations",
        "destination": "/path/linux-administration?phase=linux-monitoring-troubleshooting-and-operations",
        "permanent": false
      },
      {
        "source": "/path/linux-monitoring-troubleshooting-and-operations/:path*",
        "destination": "/path/linux-administration/linux-monitoring-troubleshooting-and-operations/:path*",
        "permanent": false
      },
      {
        "source": "/path/security-foundations",
        "destination": "/path/cybersecurity?phase=security-foundations",
        "permanent": false
      },
      {
        "source": "/path/security-foundations/:path*",
        "destination": "/path/cybersecurity/security-foundations/:path*",
        "permanent": false
      },
      {
        "source": "/path/endpoint-and-host-security",
        "destination": "/path/cybersecurity?phase=endpoint-and-host-security",
        "permanent": false
      },
      {
        "source": "/path/endpoint-and-host-security/:path*",
        "destination": "/path/cybersecurity/endpoint-and-host-security/:path*",
        "permanent": false
      },
      {
        "source": "/path/network-defence",
        "destination": "/path/cybersecurity?phase=network-defence",
        "permanent": false
      },
      {
        "source": "/path/network-defence/:path*",
        "destination": "/path/cybersecurity/network-defence/:path*",
        "permanent": false
      },
      {
        "source": "/path/monitoring-and-detection",
        "destination": "/path/cybersecurity?phase=monitoring-and-detection",
        "permanent": false
      },
      {
        "source": "/path/monitoring-and-detection/:path*",
        "destination": "/path/cybersecurity/monitoring-and-detection/:path*",
        "permanent": false
      },
      {
        "source": "/path/vulnerability-and-application-security",
        "destination": "/path/cybersecurity?phase=vulnerability-and-application-security",
        "permanent": false
      },
      {
        "source": "/path/vulnerability-and-application-security/:path*",
        "destination": "/path/cybersecurity/vulnerability-and-application-security/:path*",
        "permanent": false
      },
      {
        "source": "/path/identity-data-and-cloud-security",
        "destination": "/path/cybersecurity?phase=identity-data-and-cloud-security",
        "permanent": false
      },
      {
        "source": "/path/identity-data-and-cloud-security/:path*",
        "destination": "/path/cybersecurity/identity-data-and-cloud-security/:path*",
        "permanent": false
      },
      {
        "source": "/path/incident-response-and-forensics",
        "destination": "/path/cybersecurity?phase=incident-response-and-forensics",
        "permanent": false
      },
      {
        "source": "/path/incident-response-and-forensics/:path*",
        "destination": "/path/cybersecurity/incident-response-and-forensics/:path*",
        "permanent": false
      },
      {
        "source": "/path/risk-compliance-and-careers",
        "destination": "/path/cybersecurity?phase=risk-compliance-and-careers",
        "permanent": false
      },
      {
        "source": "/path/risk-compliance-and-careers/:path*",
        "destination": "/path/cybersecurity/risk-compliance-and-careers/:path*",
        "permanent": false
      },
      {
        "source": "/path/cloud-foundations",
        "destination": "/path/cloud-administration?phase=cloud-foundations",
        "permanent": false
      },
      {
        "source": "/path/cloud-foundations/:path*",
        "destination": "/path/cloud-administration/cloud-foundations/:path*",
        "permanent": false
      },
      {
        "source": "/path/identity-and-access",
        "destination": "/path/cloud-administration?phase=identity-and-access",
        "permanent": false
      },
      {
        "source": "/path/identity-and-access/:path*",
        "destination": "/path/cloud-administration/identity-and-access/:path*",
        "permanent": false
      },
      {
        "source": "/path/compute",
        "destination": "/path/cloud-administration?phase=compute",
        "permanent": false
      },
      {
        "source": "/path/compute/:path*",
        "destination": "/path/cloud-administration/compute/:path*",
        "permanent": false
      },
      {
        "source": "/path/cloud-networking",
        "destination": "/path/cloud-administration?phase=cloud-networking",
        "permanent": false
      },
      {
        "source": "/path/cloud-networking/:path*",
        "destination": "/path/cloud-administration/cloud-networking/:path*",
        "permanent": false
      },
      {
        "source": "/path/storage-and-data",
        "destination": "/path/cloud-administration?phase=storage-and-data",
        "permanent": false
      },
      {
        "source": "/path/storage-and-data/:path*",
        "destination": "/path/cloud-administration/storage-and-data/:path*",
        "permanent": false
      },
      {
        "source": "/path/operations-and-automation",
        "destination": "/path/cloud-administration?phase=operations-and-automation",
        "permanent": false
      },
      {
        "source": "/path/operations-and-automation/:path*",
        "destination": "/path/cloud-administration/operations-and-automation/:path*",
        "permanent": false
      },
      {
        "source": "/path/security-and-cost",
        "destination": "/path/cloud-administration?phase=security-and-cost",
        "permanent": false
      },
      {
        "source": "/path/security-and-cost/:path*",
        "destination": "/path/cloud-administration/security-and-cost/:path*",
        "permanent": false
      },
      {
        "source": "/path/architecture-and-migration",
        "destination": "/path/cloud-administration?phase=architecture-and-migration",
        "permanent": false
      },
      {
        "source": "/path/architecture-and-migration/:path*",
        "destination": "/path/cloud-administration/architecture-and-migration/:path*",
        "permanent": false
      },
      {
        "source": "/path/it-fundamentals",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/it-fundamentals/:path*",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/networking",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/networking/:path*",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/identity-and-active-directory",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/identity-and-active-directory/:path*",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/security-operations",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/security-operations/:path*",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/advanced",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/path/advanced/:path*",
        "destination": "/path/windows-administration",
        "permanent": false
      },
      {
        "source": "/jobs",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/career-match",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/career-insights",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/pathways",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/pathways/:path*",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/labs",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/labs/:path*",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/progress",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/careers",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/careers/:path*",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/assessment",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/training",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/demonstrate",
        "destination": "/path",
        "permanent": false
      },
      {
        "source": "/interviews",
        "destination": "/interview-academy",
        "permanent": false
      },
      {
        "source": "/interviews/:path*",
        "destination": "/interview-academy",
        "permanent": false
      },
      {
        "source": "/how-it-works",
        "destination": "/",
        "permanent": false
      }
    ]
  },
  "appDir": "/home/user/cyberdrill",
  "relativeAppDir": "",
  "files": [
    ".next/package.json",
    ".next/routes-manifest.json",
    ".next/server/pages-manifest.json",
    ".next/build-manifest.json",
    ".next/prerender-manifest.json",
    ".next/server/preview-props.json",
    ".next/server/functions-config-manifest.json",
    ".next/server/middleware-manifest.json",
    ".next/server/middleware-build-manifest.js",
    ".next/server/app-paths-manifest.json",
    ".next/app-path-routes-manifest.json",
    ".next/server/server-reference-manifest.js",
    ".next/server/server-reference-manifest.json",
    ".next/server/prefetch-hints.json",
    ".next/BUILD_ID",
    ".next/server/next-font-manifest.js",
    ".next/server/next-font-manifest.json",
    ".next/required-server-files.json"
  ],
  "ignore": []
}