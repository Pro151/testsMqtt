```
+ --> Test is automated.
x --> No query definitions in this section.

.
└── app/
    ├── accounts/
    │   ├── mutation/
    │   │   ├── accountCreate +
    │   │   ├── accountUpdate +
    │   │   ├── accountUpdate (accountDelete) +
    │   │   ├── accountDisable +
    │   │   ├── accountEnable +
    │   │   ├── accountAddRules +
    │   │   ├── accountRemoveRules +
    │   │   ├── accountUpdateRules +
    │   │   └── CreateToken +
    │   └── query/
    │       ├── Account +
    │       └── AccountDetails +
    ├── broker/
    │   ├── mutation/
    │   │   └── no definitions x
    │   └── query/
    │       ├── Clients +
    │       ├── ClientsDetails +
    │       ├── ServerInfo +
    │       └── ServerConfig +
    ├── dashboard/
    │   ├── mutation/
    │   │   └── no definitions x
    │   └── query/
    │       ├── Version +
    │       └── DashboardData +
    ├── integrations/
    │   ├── mutation/
    │   │   ├── KafkaUpdateAndReconnect
    │   │   └── KafkaUpdatePubFilters
    │   └── query/
    │       └── Kafka
    ├── mqtt-client/
    │   ├── mutation/
    │   │   └── no definitions x
    │   └── query/
    │       └── MqttServerConfig
    ├── uns/
    │   ├── mutation/
    │   │   ├── KafkaUpdatePubFilters +
    │   │   ├── NamespaceRename +
    │   │   ├── NamespaceUpdateRules +
    │   │   └── TopicRemove +
    │   └── query/
    │       ├── Namespace +
    │       ├── NamespaceClasses +
    │       ├── Topics +
    │       └── KafkaPubFilters +
    └── upgrade/
        ├── mutation/
        │   ├── UploadUpdFile
        │   ├── ExecuteUpgrade
        │   └── DeleteUpdFile
        └── query/
            ├── ListUpdFiles
            └── GetUpdateLog
```