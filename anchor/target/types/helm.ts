/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/helm.json`.
 */
export type Helm = {
  "address": "D9nBEe6FjDwub19rBUPUsThMqgBYF4aGCNaYBVcGr2zf",
  "metadata": {
    "name": "helm",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "instructions": [
    {
      "name": "activateAuction",
      "discriminator": [
        212,
        24,
        210,
        7,
        183,
        147,
        66,
        109
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "auction",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "addAdmin",
      "discriminator": [
        177,
        236,
        33,
        205,
        124,
        152,
        55,
        186
      ],
      "accounts": [
        {
          "name": "adminList",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  100,
                  109,
                  105,
                  110,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "twitterAccount",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "owner",
          "writable": true,
          "signer": true
        }
      ],
      "args": [
        {
          "name": "admin",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "addCreator",
      "discriminator": [
        120,
        140,
        147,
        174,
        149,
        203,
        237,
        81
      ],
      "accounts": [
        {
          "name": "creatorList",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  114,
                  101,
                  97,
                  116,
                  111,
                  114,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "twitterAccount",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "owner",
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "creator",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "addCreatorToBrandCampaign",
      "discriminator": [
        138,
        12,
        66,
        56,
        210,
        148,
        102,
        62
      ],
      "accounts": [
        {
          "name": "brandWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "creatorWallet",
          "writable": true
        },
        {
          "name": "campaign",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "campaignEscrow",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110,
                  95,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "creatorPayment",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  114,
                  101,
                  97,
                  116,
                  111,
                  114,
                  95,
                  112,
                  97,
                  121,
                  109,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        },
        {
          "name": "creatorId",
          "type": "string"
        },
        {
          "name": "basePayment",
          "type": "u64"
        },
        {
          "name": "maxBonus",
          "type": "u64"
        }
      ]
    },
    {
      "name": "approveContent",
      "discriminator": [
        226,
        212,
        140,
        223,
        153,
        34,
        158,
        189
      ],
      "accounts": [
        {
          "name": "content",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "content.twitter_account",
                "account": "content"
              },
              {
                "kind": "account",
                "path": "content.author",
                "account": "content"
              },
              {
                "kind": "account",
                "path": "content.content_hash",
                "account": "content"
              }
            ]
          }
        },
        {
          "name": "twitterAccount",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "adminList",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  100,
                  109,
                  105,
                  110,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "cancelAuction",
      "discriminator": [
        156,
        43,
        197,
        110,
        218,
        105,
        143,
        182
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "auction",
          "writable": true
        },
        {
          "name": "slot",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "cancelContent",
      "discriminator": [
        168,
        227,
        134,
        214,
        215,
        48,
        160,
        15
      ],
      "accounts": [
        {
          "name": "content",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "content.twitter_account",
                "account": "content"
              },
              {
                "kind": "account",
                "path": "content.author",
                "account": "content"
              },
              {
                "kind": "account",
                "path": "content.content_hash",
                "account": "content"
              }
            ]
          }
        },
        {
          "name": "twitterAccount",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "adminList",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  100,
                  109,
                  105,
                  110,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "completeRevision",
      "discriminator": [
        172,
        96,
        64,
        166,
        24,
        144,
        96,
        40
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "auction"
        },
        {
          "name": "revisionRequest",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "confirmDelivery",
      "discriminator": [
        11,
        109,
        227,
        53,
        179,
        190,
        88,
        155
      ],
      "accounts": [
        {
          "name": "winner",
          "writable": true,
          "signer": true
        },
        {
          "name": "auction"
        },
        {
          "name": "slot",
          "writable": true
        },
        {
          "name": "contentDelivery",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "action",
          "type": {
            "defined": {
              "name": "deliveryAction"
            }
          }
        }
      ]
    },
    {
      "name": "createAuction",
      "discriminator": [
        234,
        6,
        201,
        246,
        47,
        219,
        176,
        107
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "slot",
          "writable": true
        },
        {
          "name": "auction",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  108,
                  111,
                  116,
                  45,
                  97,
                  117,
                  99,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "slot"
              }
            ]
          }
        },
        {
          "name": "escrow",
          "writable": true,
          "signer": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "rent",
          "address": "SysvarRent111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "title",
          "type": "string"
        },
        {
          "name": "description",
          "type": "string"
        },
        {
          "name": "category",
          "type": "string"
        },
        {
          "name": "basePrice",
          "type": "u64"
        },
        {
          "name": "startsAt",
          "type": "i64"
        },
        {
          "name": "durationSeconds",
          "type": "i64"
        },
        {
          "name": "nftRequired",
          "type": "bool"
        },
        {
          "name": "nftCollection",
          "type": {
            "option": "pubkey"
          }
        }
      ]
    },
    {
      "name": "createBrandCampaign",
      "docs": [
        "",
        "CODE FOR BRAND CAMPAIGN REGISTRY FUNCTION",
        "",
        "",
        "",
        "",
        ""
      ],
      "discriminator": [
        131,
        44,
        131,
        191,
        223,
        222,
        154,
        77
      ],
      "accounts": [
        {
          "name": "brandWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "campaign",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        },
        {
          "name": "configHash",
          "type": "string"
        }
      ]
    },
    {
      "name": "createSlot",
      "discriminator": [
        176,
        223,
        119,
        65,
        9,
        168,
        136,
        59
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "slot",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  101,
                  110,
                  116,
                  45,
                  115,
                  108,
                  111,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              },
              {
                "kind": "arg",
                "path": "slotDate"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "slotDate",
          "type": "i64"
        },
        {
          "name": "slotTime",
          "type": "string"
        },
        {
          "name": "expectedEngagement",
          "type": "u16"
        },
        {
          "name": "maxRevisions",
          "type": "u8"
        }
      ]
    },
    {
      "name": "deliverContent",
      "discriminator": [
        189,
        164,
        130,
        126,
        12,
        241,
        191,
        45
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "auction"
        },
        {
          "name": "contentDelivery",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  101,
                  110,
                  116,
                  45,
                  100,
                  101,
                  108,
                  105,
                  118,
                  101,
                  114,
                  121
                ]
              },
              {
                "kind": "account",
                "path": "auction"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "contentUri",
          "type": "string"
        }
      ]
    },
    {
      "name": "endAuction",
      "discriminator": [
        252,
        110,
        101,
        234,
        66,
        104,
        28,
        87
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "auction",
          "writable": true
        },
        {
          "name": "slot",
          "writable": true
        },
        {
          "name": "escrow",
          "writable": true
        },
        {
          "name": "creatorUsdcAccount",
          "writable": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "fileBrandDispute",
      "discriminator": [
        132,
        106,
        57,
        2,
        90,
        247,
        61,
        139
      ],
      "accounts": [
        {
          "name": "brandWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "creatorWallet",
          "writable": true
        },
        {
          "name": "campaign",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "campaignEscrow",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110,
                  95,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "creatorPayment",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  114,
                  101,
                  97,
                  116,
                  111,
                  114,
                  95,
                  112,
                  97,
                  121,
                  109,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              }
            ]
          }
        },
        {
          "name": "dispute",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  105,
                  115,
                  112,
                  117,
                  116,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              },
              {
                "kind": "arg",
                "path": "disputeId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        },
        {
          "name": "creatorId",
          "type": "string"
        },
        {
          "name": "disputeId",
          "type": "string"
        },
        {
          "name": "disputeReason",
          "type": "string"
        },
        {
          "name": "evidence",
          "type": "string"
        }
      ]
    },
    {
      "name": "fileCreatorDispute",
      "discriminator": [
        179,
        56,
        101,
        237,
        18,
        201,
        186,
        231
      ],
      "accounts": [
        {
          "name": "creatorWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "brandWallet"
        },
        {
          "name": "campaign",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "creatorPayment",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  114,
                  101,
                  97,
                  116,
                  111,
                  114,
                  95,
                  112,
                  97,
                  121,
                  109,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              }
            ]
          }
        },
        {
          "name": "dispute",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  105,
                  115,
                  112,
                  117,
                  116,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              },
              {
                "kind": "arg",
                "path": "disputeId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        },
        {
          "name": "creatorId",
          "type": "string"
        },
        {
          "name": "disputeId",
          "type": "string"
        },
        {
          "name": "disputeReason",
          "type": "string"
        },
        {
          "name": "evidence",
          "type": "string"
        }
      ]
    },
    {
      "name": "initializeCampaignEscrow",
      "discriminator": [
        32,
        170,
        94,
        203,
        255,
        96,
        51,
        123
      ],
      "accounts": [
        {
          "name": "brandWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "campaign",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "campaignEscrow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110,
                  95,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "brandTokenAccount",
          "writable": true
        },
        {
          "name": "escrowTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  115,
                  99,
                  114,
                  111,
                  119,
                  95,
                  116,
                  111,
                  107,
                  101,
                  110,
                  95,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "rent",
          "address": "SysvarRent111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        },
        {
          "name": "totalBudget",
          "type": "u64"
        }
      ]
    },
    {
      "name": "initializeCreatorSlotAuctionPlatform",
      "docs": [
        "",
        "CODE FOR CREATOR SLOT AUCTION",
        "",
        "",
        "",
        "",
        ""
      ],
      "discriminator": [
        98,
        213,
        12,
        175,
        241,
        140,
        39,
        124
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "platformConfig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  116,
                  102,
                  111,
                  114,
                  109,
                  45,
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "feeVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  102,
                  101,
                  101,
                  45,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "platformConfig"
              }
            ]
          }
        },
        {
          "name": "feeVaultTokenAccount",
          "writable": true,
          "signer": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "rent",
          "address": "SysvarRent111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "feeBasisPoints",
          "type": "u16"
        },
        {
          "name": "authorizedFeeRecipients",
          "type": {
            "vec": "pubkey"
          }
        }
      ]
    },
    {
      "name": "manageFeeRecipients",
      "discriminator": [
        109,
        149,
        184,
        10,
        146,
        250,
        116,
        111
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "platformConfig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  116,
                  102,
                  111,
                  114,
                  109,
                  45,
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "recipient",
          "docs": [
            "for now //TODO later",
            "The recipient to add or remove"
          ]
        }
      ],
      "args": [
        {
          "name": "action",
          "type": {
            "defined": {
              "name": "recipientAction"
            }
          }
        }
      ]
    },
    {
      "name": "payBasePayment",
      "discriminator": [
        184,
        183,
        200,
        185,
        212,
        0,
        177,
        158
      ],
      "accounts": [
        {
          "name": "platformAuthority",
          "writable": true,
          "signer": true
        },
        {
          "name": "campaign",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "campaignEscrow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110,
                  95,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "creatorPayment",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  114,
                  101,
                  97,
                  116,
                  111,
                  114,
                  95,
                  112,
                  97,
                  121,
                  109,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              }
            ]
          }
        },
        {
          "name": "escrowTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  115,
                  99,
                  114,
                  111,
                  119,
                  95,
                  116,
                  111,
                  107,
                  101,
                  110,
                  95,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "creatorTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        },
        {
          "name": "creatorId",
          "type": "string"
        }
      ]
    },
    {
      "name": "payBonus",
      "discriminator": [
        215,
        123,
        203,
        32,
        15,
        150,
        81,
        148
      ],
      "accounts": [
        {
          "name": "platformAuthority",
          "writable": true,
          "signer": true
        },
        {
          "name": "campaign",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "campaignEscrow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110,
                  95,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "creatorPayment",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  114,
                  101,
                  97,
                  116,
                  111,
                  114,
                  95,
                  112,
                  97,
                  121,
                  109,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              }
            ]
          }
        },
        {
          "name": "escrowTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  115,
                  99,
                  114,
                  111,
                  119,
                  95,
                  116,
                  111,
                  107,
                  101,
                  110,
                  95,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "creatorTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        },
        {
          "name": "creatorId",
          "type": "string"
        },
        {
          "name": "bonusAmount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "placeBid",
      "discriminator": [
        238,
        77,
        148,
        91,
        200,
        151,
        92,
        146
      ],
      "accounts": [
        {
          "name": "bidder",
          "writable": true,
          "signer": true
        },
        {
          "name": "auction",
          "writable": true
        },
        {
          "name": "escrow",
          "writable": true
        },
        {
          "name": "bidderUsdcAccount",
          "writable": true
        },
        {
          "name": "bid",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  105,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "auction"
              },
              {
                "kind": "account",
                "path": "bidder"
              }
            ]
          }
        },
        {
          "name": "platformConfig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  116,
                  102,
                  111,
                  114,
                  109,
                  45,
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "feeVault",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  102,
                  101,
                  101,
                  45,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "platformConfig"
              }
            ]
          }
        },
        {
          "name": "feeVaultTokenAccount",
          "writable": true
        },
        {
          "name": "previousHighestBid",
          "docs": [
            "Optional reference to the previous highest bid account",
            "This is needed for client compatibility"
          ],
          "optional": true
        },
        {
          "name": "nftMetadata",
          "optional": true
        },
        {
          "name": "nftTokenAccount",
          "optional": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "rent",
          "address": "SysvarRent111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "reclaimRemainingFunds",
      "discriminator": [
        149,
        199,
        54,
        122,
        207,
        44,
        3,
        32
      ],
      "accounts": [
        {
          "name": "brandWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "campaign",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "campaignEscrow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110,
                  95,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "escrowTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  115,
                  99,
                  114,
                  111,
                  119,
                  95,
                  116,
                  111,
                  107,
                  101,
                  110,
                  95,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "brandTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        }
      ]
    },
    {
      "name": "refundBid",
      "discriminator": [
        171,
        145,
        79,
        190,
        16,
        50,
        10,
        24
      ],
      "accounts": [
        {
          "name": "bidder",
          "writable": true,
          "signer": true
        },
        {
          "name": "bid",
          "writable": true
        },
        {
          "name": "auction",
          "writable": true
        },
        {
          "name": "escrow",
          "writable": true
        },
        {
          "name": "bidderUsdcAccount",
          "writable": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "registerTwitterAccount",
      "docs": [
        "",
        "Code for collaboration and solo workers"
      ],
      "discriminator": [
        4,
        47,
        118,
        85,
        157,
        85,
        181,
        238
      ],
      "accounts": [
        {
          "name": "twitterAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "twitterId"
              }
            ]
          }
        },
        {
          "name": "adminList",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  100,
                  109,
                  105,
                  110,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "twitterId"
              }
            ]
          }
        },
        {
          "name": "creatorList",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  114,
                  101,
                  97,
                  116,
                  111,
                  114,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "twitterId"
              }
            ]
          }
        },
        {
          "name": "owner",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "twitterId",
          "type": "string"
        },
        {
          "name": "twitterHandle",
          "type": "string"
        }
      ]
    },
    {
      "name": "rejectContent",
      "discriminator": [
        32,
        251,
        81,
        216,
        95,
        188,
        171,
        42
      ],
      "accounts": [
        {
          "name": "content",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "content.twitter_account",
                "account": "content"
              },
              {
                "kind": "account",
                "path": "content.author",
                "account": "content"
              },
              {
                "kind": "account",
                "path": "content.content_hash",
                "account": "content"
              }
            ]
          }
        },
        {
          "name": "twitterAccount",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "adminList",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  100,
                  109,
                  105,
                  110,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true
        }
      ],
      "args": [
        {
          "name": "reason",
          "type": "string"
        }
      ]
    },
    {
      "name": "removeAdmin",
      "discriminator": [
        74,
        202,
        71,
        106,
        252,
        31,
        72,
        183
      ],
      "accounts": [
        {
          "name": "adminList",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  100,
                  109,
                  105,
                  110,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "twitterAccount",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "owner",
          "writable": true,
          "signer": true
        }
      ],
      "args": [
        {
          "name": "admin",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "removeCreator",
      "discriminator": [
        125,
        152,
        5,
        6,
        49,
        239,
        31,
        166
      ],
      "accounts": [
        {
          "name": "creatorList",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  114,
                  101,
                  97,
                  116,
                  111,
                  114,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "twitterAccount",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "owner",
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "creator",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "requestRevision",
      "discriminator": [
        205,
        195,
        75,
        171,
        242,
        149,
        90,
        14
      ],
      "accounts": [
        {
          "name": "requester",
          "writable": true,
          "signer": true
        },
        {
          "name": "auction"
        },
        {
          "name": "slot",
          "writable": true
        },
        {
          "name": "revisionCounter",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  118,
                  105,
                  115,
                  105,
                  111,
                  110,
                  45,
                  99,
                  111,
                  117,
                  110,
                  116,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "auction"
              }
            ]
          }
        },
        {
          "name": "revisionRequest",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  118,
                  105,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "auction"
              },
              {
                "kind": "account",
                "path": "revision_counter.count",
                "account": "revisionCounter"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "description",
          "type": "string"
        }
      ]
    },
    {
      "name": "resolveDispute",
      "discriminator": [
        231,
        6,
        202,
        6,
        96,
        103,
        12,
        230
      ],
      "accounts": [
        {
          "name": "platformAuthority",
          "writable": true,
          "signer": true
        },
        {
          "name": "refundRecipient",
          "writable": true
        },
        {
          "name": "campaign",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "campaignEscrow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110,
                  95,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "creatorPayment",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  114,
                  101,
                  97,
                  116,
                  111,
                  114,
                  95,
                  112,
                  97,
                  121,
                  109,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              }
            ]
          }
        },
        {
          "name": "dispute",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  105,
                  115,
                  112,
                  117,
                  116,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              },
              {
                "kind": "arg",
                "path": "disputeId"
              }
            ]
          }
        },
        {
          "name": "escrowTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  115,
                  99,
                  114,
                  111,
                  119,
                  95,
                  116,
                  111,
                  107,
                  101,
                  110,
                  95,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              }
            ]
          }
        },
        {
          "name": "recipientTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        },
        {
          "name": "creatorId",
          "type": "string"
        },
        {
          "name": "disputeId",
          "type": "string"
        },
        {
          "name": "resolution",
          "type": "u8"
        },
        {
          "name": "refundAmount",
          "type": "u64"
        },
        {
          "name": "resolutionNotes",
          "type": "string"
        }
      ]
    },
    {
      "name": "respondToDispute",
      "discriminator": [
        212,
        2,
        194,
        244,
        37,
        73,
        173,
        201
      ],
      "accounts": [
        {
          "name": "responder",
          "writable": true,
          "signer": true
        },
        {
          "name": "dispute",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  105,
                  115,
                  112,
                  117,
                  116,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "campaignId"
              },
              {
                "kind": "arg",
                "path": "creatorId"
              },
              {
                "kind": "arg",
                "path": "disputeId"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "campaignId",
          "type": "string"
        },
        {
          "name": "creatorId",
          "type": "string"
        },
        {
          "name": "disputeId",
          "type": "string"
        },
        {
          "name": "response",
          "type": "string"
        }
      ]
    },
    {
      "name": "submitForApproval",
      "discriminator": [
        91,
        188,
        21,
        190,
        3,
        3,
        113,
        133
      ],
      "accounts": [
        {
          "name": "content",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "authority"
              },
              {
                "kind": "arg",
                "path": "contentHash"
              }
            ]
          }
        },
        {
          "name": "twitterAccount",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "adminList",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  100,
                  109,
                  105,
                  110,
                  45,
                  108,
                  105,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "contentType",
          "type": {
            "defined": {
              "name": "contentType"
            }
          }
        },
        {
          "name": "contentHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "scheduledFor",
          "type": {
            "option": "i64"
          }
        }
      ]
    },
    {
      "name": "updateBrandCampaignStatus",
      "discriminator": [
        46,
        44,
        32,
        174,
        181,
        105,
        225,
        202
      ],
      "accounts": [
        {
          "name": "campaign",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              }
            ]
          }
        },
        {
          "name": "brandWallet",
          "signer": true
        }
      ],
      "args": [
        {
          "name": "newStatus",
          "type": "u8"
        }
      ]
    },
    {
      "name": "verifyBrandCampaign",
      "discriminator": [
        29,
        32,
        170,
        109,
        242,
        126,
        86,
        26
      ],
      "accounts": [
        {
          "name": "campaign",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  109,
                  112,
                  97,
                  105,
                  103,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "configHashToVerify",
          "type": "string"
        }
      ]
    },
    {
      "name": "verifyTwitterAccount",
      "discriminator": [
        172,
        209,
        187,
        165,
        197,
        92,
        205,
        59
      ],
      "accounts": [
        {
          "name": "twitterAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  119,
                  105,
                  116,
                  116,
                  101,
                  114,
                  45,
                  97,
                  99,
                  99,
                  111,
                  117,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              }
            ]
          }
        },
        {
          "name": "owner",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "withdrawFees",
      "discriminator": [
        198,
        212,
        171,
        109,
        144,
        215,
        174,
        89
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "platformConfig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  116,
                  102,
                  111,
                  114,
                  109,
                  45,
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "feeVault",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  102,
                  101,
                  101,
                  45,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "platformConfig"
              }
            ]
          }
        },
        {
          "name": "feeVaultTokenAccount",
          "writable": true
        },
        {
          "name": "recipientTokenAccount",
          "writable": true
        },
        {
          "name": "recipient",
          "docs": [
            "TODO later",
            "The wallet that will receive the withdrawn fees",
            "Must be one of the authorized fee recipients in the platform config"
          ]
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "adminList",
      "discriminator": [
        253,
        56,
        210,
        167,
        203,
        37,
        230,
        165
      ]
    },
    {
      "name": "bid",
      "discriminator": [
        143,
        246,
        48,
        245,
        42,
        145,
        180,
        88
      ]
    },
    {
      "name": "campaign",
      "discriminator": [
        50,
        40,
        49,
        11,
        157,
        220,
        229,
        192
      ]
    },
    {
      "name": "campaignEscrow",
      "discriminator": [
        192,
        220,
        203,
        27,
        197,
        195,
        229,
        70
      ]
    },
    {
      "name": "content",
      "discriminator": [
        3,
        76,
        253,
        21,
        4,
        198,
        52,
        206
      ]
    },
    {
      "name": "contentDelivery",
      "discriminator": [
        47,
        37,
        92,
        96,
        195,
        8,
        251,
        70
      ]
    },
    {
      "name": "contentSlot",
      "discriminator": [
        240,
        203,
        111,
        236,
        139,
        17,
        195,
        185
      ]
    },
    {
      "name": "creatorList",
      "discriminator": [
        101,
        103,
        204,
        188,
        6,
        221,
        70,
        109
      ]
    },
    {
      "name": "creatorPayment",
      "discriminator": [
        215,
        34,
        139,
        225,
        21,
        135,
        162,
        121
      ]
    },
    {
      "name": "dispute",
      "discriminator": [
        36,
        49,
        241,
        67,
        40,
        36,
        241,
        74
      ]
    },
    {
      "name": "feeVault",
      "discriminator": [
        192,
        178,
        69,
        232,
        58,
        149,
        157,
        132
      ]
    },
    {
      "name": "platformConfig",
      "discriminator": [
        160,
        78,
        128,
        0,
        248,
        83,
        230,
        160
      ]
    },
    {
      "name": "revisionCounter",
      "discriminator": [
        89,
        7,
        108,
        57,
        139,
        214,
        24,
        240
      ]
    },
    {
      "name": "revisionRequest",
      "discriminator": [
        88,
        134,
        135,
        210,
        22,
        155,
        148,
        164
      ]
    },
    {
      "name": "slotAuction",
      "discriminator": [
        12,
        233,
        62,
        145,
        92,
        186,
        156,
        17
      ]
    },
    {
      "name": "twitterAccount",
      "discriminator": [
        37,
        124,
        30,
        178,
        50,
        255,
        76,
        25
      ]
    }
  ],
  "events": [
    {
      "name": "disputeEvent",
      "discriminator": [
        126,
        38,
        84,
        69,
        224,
        122,
        151,
        67
      ]
    },
    {
      "name": "disputeResolutionEvent",
      "discriminator": [
        5,
        163,
        55,
        56,
        126,
        120,
        247,
        66
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "insufficientFunds",
      "msg": "Insufficient funds in escrow"
    },
    {
      "code": 6001,
      "name": "paymentAlreadyProcessed",
      "msg": "Payment already processed"
    },
    {
      "code": 6002,
      "name": "basePaymentNotProcessed",
      "msg": "Base payment not processed yet"
    },
    {
      "code": 6003,
      "name": "invalidCreatorTokenAccount",
      "msg": "Invalid creator token account"
    },
    {
      "code": 6004,
      "name": "invalidBrandTokenAccount",
      "msg": "Invalid brand token account"
    },
    {
      "code": 6005,
      "name": "bonusExceedsMaximum",
      "msg": "Bonus amount exceeds maximum"
    },
    {
      "code": 6006,
      "name": "noFundsToReclaim",
      "msg": "No funds to reclaim"
    },
    {
      "code": 6007,
      "name": "calculationError",
      "msg": "Calculation error"
    },
    {
      "code": 6008,
      "name": "insufficientFundsForRefund",
      "msg": "Insufficient funds for refund"
    },
    {
      "code": 6009,
      "name": "campaignAlreadyExists",
      "msg": "Campaign already exists"
    },
    {
      "code": 6010,
      "name": "campaignNotActive",
      "msg": "Campaign is not active"
    },
    {
      "code": 6011,
      "name": "campaignNotCompleted",
      "msg": "Campaign is not completed"
    },
    {
      "code": 6012,
      "name": "campaignHashMismatch",
      "msg": "Campaign hash mismatch"
    },
    {
      "code": 6013,
      "name": "invalidCampaignStatus",
      "msg": "Invalid campaign status"
    },
    {
      "code": 6014,
      "name": "disputeNotInFiledState",
      "msg": "Dispute is not in FILED state"
    },
    {
      "code": 6015,
      "name": "disputeNotUnderReview",
      "msg": "Dispute is not under review"
    },
    {
      "code": 6016,
      "name": "invalidResolution",
      "msg": "Invalid resolution type"
    },
    {
      "code": 6017,
      "name": "invalidBrandWallet",
      "msg": "Invalid brand wallet"
    },
    {
      "code": 6018,
      "name": "invalidCreatorWallet",
      "msg": "Invalid creator wallet"
    },
    {
      "code": 6019,
      "name": "twitterAccountNotVerified",
      "msg": "Twitter account not verified"
    },
    {
      "code": 6020,
      "name": "alreadyVerified",
      "msg": "Twitter account already verified"
    },
    {
      "code": 6021,
      "name": "invalidTwitterHandle",
      "msg": "Invalid Twitter handle format"
    },
    {
      "code": 6022,
      "name": "invalidTwitterId",
      "msg": "Invalid Twitter ID format"
    },
    {
      "code": 6023,
      "name": "invalidTwitterAccount",
      "msg": "Invalid Twitter account"
    },
    {
      "code": 6024,
      "name": "invalidContentStatus",
      "msg": "Invalid content status for operation"
    },
    {
      "code": 6025,
      "name": "contentInTerminalState",
      "msg": "Content is in terminal state"
    },
    {
      "code": 6026,
      "name": "contentNotActive",
      "msg": "Content not active"
    },
    {
      "code": 6027,
      "name": "invalidStateTransition",
      "msg": "Invalid state transition"
    },
    {
      "code": 6028,
      "name": "alreadySubmitted",
      "msg": "Content already submitted for approval"
    },
    {
      "code": 6029,
      "name": "alreadyApproved",
      "msg": "Content already approved by this admin"
    },
    {
      "code": 6030,
      "name": "insufficientApprovals",
      "msg": "Insufficient approvals"
    },
    {
      "code": 6031,
      "name": "invalidRequiredApprovals",
      "msg": "Invalid minimum required approvals"
    },
    {
      "code": 6032,
      "name": "adminAlreadyExists",
      "msg": "Admin already exists"
    },
    {
      "code": 6033,
      "name": "adminDoesNotExist",
      "msg": "Admin does not exist"
    },
    {
      "code": 6034,
      "name": "cannotRemoveLastAdmin",
      "msg": "Cannot remove last admin"
    },
    {
      "code": 6035,
      "name": "maxAdminsReached",
      "msg": "Maximum number of admins reached"
    },
    {
      "code": 6036,
      "name": "creatorAlreadyExists",
      "msg": "Creator already exists"
    },
    {
      "code": 6037,
      "name": "creatorDoesNotExist",
      "msg": "Creator does not exist"
    },
    {
      "code": 6038,
      "name": "maxCreatorsReached",
      "msg": "Maximum number of creators reached"
    },
    {
      "code": 6039,
      "name": "invalidScheduleTime",
      "msg": "Invalid scheduling time"
    },
    {
      "code": 6040,
      "name": "scheduleTimeRequired",
      "msg": "Schedule time required"
    },
    {
      "code": 6041,
      "name": "scheduleTimeInPast",
      "msg": "Schedule time in past"
    },
    {
      "code": 6042,
      "name": "unauthorized",
      "msg": "Not authorized"
    },
    {
      "code": 6043,
      "name": "invalidContentHash",
      "msg": "Invalid content hash"
    },
    {
      "code": 6044,
      "name": "contentTooLong",
      "msg": "Content too long"
    },
    {
      "code": 6045,
      "name": "threadTooLong",
      "msg": "Thread too long"
    },
    {
      "code": 6046,
      "name": "tooManyRequests",
      "msg": "Too many requests"
    },
    {
      "code": 6047,
      "name": "auctionNotStarted",
      "msg": "Auction has not started yet"
    },
    {
      "code": 6048,
      "name": "auctionEnded",
      "msg": "Auction has already ended"
    },
    {
      "code": 6049,
      "name": "auctionNotActive",
      "msg": "Auction is not active"
    },
    {
      "code": 6050,
      "name": "auctionNotEnded",
      "msg": "Auction has not ended yet"
    },
    {
      "code": 6051,
      "name": "bidTooLow",
      "msg": "Bid is too low"
    },
    {
      "code": 6052,
      "name": "maxRevisionsReached",
      "msg": "Maximum number of revisions already used"
    },
    {
      "code": 6053,
      "name": "nftRequirementNotMet",
      "msg": "Required NFT not owned by bidder"
    },
    {
      "code": 6054,
      "name": "slotNotAvailable",
      "msg": "Slot is not available"
    },
    {
      "code": 6055,
      "name": "invalidTimeframe",
      "msg": "Invalid auction timeframe"
    },
    {
      "code": 6056,
      "name": "cannotCancelWithBids",
      "msg": "Cannot cancel auction with active bids"
    },
    {
      "code": 6057,
      "name": "invalidFeeBasisPoints",
      "msg": "Invalid fee basis points"
    },
    {
      "code": 6058,
      "name": "insufficientBalance",
      "msg": "Insufficient token balance"
    },
    {
      "code": 6059,
      "name": "invalidTokenAccount",
      "msg": "Invalid token account"
    },
    {
      "code": 6060,
      "name": "revisionNotPending",
      "msg": "Revision not pending"
    },
    {
      "code": 6061,
      "name": "bidAlreadyRefunded",
      "msg": "Bid already refunded"
    },
    {
      "code": 6062,
      "name": "unauthorizedRecipient",
      "msg": "Recipient not authorized to receive fees"
    },
    {
      "code": 6063,
      "name": "noAuthorizedRecipients",
      "msg": "No authorized fee recipients provided"
    }
  ],
  "types": [
    {
      "name": "adminList",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "docs": [
              "The Twitter account this admin list belongs to"
            ],
            "type": "pubkey"
          },
          {
            "name": "admins",
            "docs": [
              "List of admin public keys that can approve content"
            ],
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "authority",
            "docs": [
              "Authority who can add/remove admins (usually twitter_account owner)"
            ],
            "type": "pubkey"
          },
          {
            "name": "bump",
            "docs": [
              "Bump for PDA derivation"
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "auctionStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "created"
          },
          {
            "name": "active"
          },
          {
            "name": "ended"
          },
          {
            "name": "completed"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "bid",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "type": "pubkey"
          },
          {
            "name": "bidder",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "bidStatus"
              }
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "bidStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "active"
          },
          {
            "name": "outbid"
          },
          {
            "name": "won"
          },
          {
            "name": "refunded"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "campaign",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaignId",
            "type": "string"
          },
          {
            "name": "configHash",
            "type": "string"
          },
          {
            "name": "brandWallet",
            "type": "pubkey"
          },
          {
            "name": "creationTimestamp",
            "type": "i64"
          },
          {
            "name": "status",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "campaignEscrow",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaignId",
            "type": "string"
          },
          {
            "name": "totalFunds",
            "type": "u64"
          },
          {
            "name": "brandWallet",
            "type": "pubkey"
          },
          {
            "name": "remainingFunds",
            "type": "u64"
          },
          {
            "name": "creationTimestamp",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "content",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "docs": [
              "Reference to the Twitter account this content belongs to"
            ],
            "type": "pubkey"
          },
          {
            "name": "author",
            "docs": [
              "Content creator's public key"
            ],
            "type": "pubkey"
          },
          {
            "name": "contentType",
            "docs": [
              "Content type (single tweet or thread)"
            ],
            "type": {
              "defined": {
                "name": "contentType"
              }
            }
          },
          {
            "name": "contentHash",
            "docs": [
              "Keccak256 hash of the content"
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "scheduledFor",
            "docs": [
              "Unix timestamp for scheduled publication"
            ],
            "type": {
              "option": "i64"
            }
          },
          {
            "name": "status",
            "docs": [
              "Current content status"
            ],
            "type": {
              "defined": {
                "name": "contentStatus"
              }
            }
          },
          {
            "name": "approvals",
            "docs": [
              "List of admin approvals"
            ],
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "rejectionReason",
            "docs": [
              "Reason for rejection if rejected"
            ],
            "type": {
              "option": "string"
            }
          },
          {
            "name": "failureReason",
            "docs": [
              "Reason for failure if failed"
            ],
            "type": {
              "option": "string"
            }
          },
          {
            "name": "createdAt",
            "docs": [
              "When the content was created"
            ],
            "type": "i64"
          },
          {
            "name": "updatedAt",
            "docs": [
              "Last time content was modified"
            ],
            "type": "i64"
          },
          {
            "name": "bump",
            "docs": [
              "Bump for PDA derivation"
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "contentDelivery",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "type": "pubkey"
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "winner",
            "type": "pubkey"
          },
          {
            "name": "contentUri",
            "type": "string"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "deliveryStatus"
              }
            }
          },
          {
            "name": "submittedAt",
            "type": {
              "option": "i64"
            }
          },
          {
            "name": "resolvedAt",
            "type": {
              "option": "i64"
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "contentSlot",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "slotDate",
            "type": "i64"
          },
          {
            "name": "slotTime",
            "type": "string"
          },
          {
            "name": "expectedEngagement",
            "type": "u16"
          },
          {
            "name": "maxRevisions",
            "type": "u8"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "slotStatus"
              }
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "contentStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "draft"
          },
          {
            "name": "pendingApproval"
          },
          {
            "name": "approved"
          },
          {
            "name": "rejected"
          },
          {
            "name": "published"
          },
          {
            "name": "failed"
          },
          {
            "name": "canceled"
          }
        ]
      }
    },
    {
      "name": "contentType",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "tweet"
          },
          {
            "name": "thread",
            "fields": [
              {
                "name": "tweetCount",
                "type": "u8"
              }
            ]
          }
        ]
      }
    },
    {
      "name": "creatorList",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "docs": [
              "The Twitter account this creator list belongs to"
            ],
            "type": "pubkey"
          },
          {
            "name": "creators",
            "docs": [
              "List of creator public keys that can create content"
            ],
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "authority",
            "docs": [
              "Authority who can add/remove creators (usually twitter_account owner)"
            ],
            "type": "pubkey"
          },
          {
            "name": "bump",
            "docs": [
              "Bump for PDA derivation"
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "creatorPayment",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaignId",
            "type": "string"
          },
          {
            "name": "creatorId",
            "type": "string"
          },
          {
            "name": "creatorWallet",
            "type": "pubkey"
          },
          {
            "name": "basePaymentAmount",
            "type": "u64"
          },
          {
            "name": "basePaymentPaid",
            "type": "bool"
          },
          {
            "name": "maxBonusAmount",
            "type": "u64"
          },
          {
            "name": "bonusPaidAmount",
            "type": "u64"
          },
          {
            "name": "paymentStatus",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "deliveryAction",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "accept"
          },
          {
            "name": "reject"
          }
        ]
      }
    },
    {
      "name": "deliveryStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "notSubmitted"
          },
          {
            "name": "submitted"
          },
          {
            "name": "accepted"
          },
          {
            "name": "rejected"
          }
        ]
      }
    },
    {
      "name": "dispute",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaignId",
            "type": "string"
          },
          {
            "name": "creatorId",
            "type": "string"
          },
          {
            "name": "disputeId",
            "type": "string"
          },
          {
            "name": "brandWallet",
            "type": "pubkey"
          },
          {
            "name": "creatorWallet",
            "type": "pubkey"
          },
          {
            "name": "initiatedBy",
            "type": "u8"
          },
          {
            "name": "status",
            "type": "u8"
          },
          {
            "name": "brandEvidence",
            "type": "string"
          },
          {
            "name": "creatorEvidence",
            "type": "string"
          },
          {
            "name": "creationTimestamp",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "disputeEvent",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaignId",
            "type": "string"
          },
          {
            "name": "creatorId",
            "type": "string"
          },
          {
            "name": "disputeId",
            "type": "string"
          },
          {
            "name": "action",
            "type": "string"
          },
          {
            "name": "initiatedBy",
            "type": "string"
          },
          {
            "name": "reason",
            "type": "string"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "disputeResolutionEvent",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaignId",
            "type": "string"
          },
          {
            "name": "creatorId",
            "type": "string"
          },
          {
            "name": "disputeId",
            "type": "string"
          },
          {
            "name": "resolutionType",
            "type": "string"
          },
          {
            "name": "refundAmount",
            "type": "u64"
          },
          {
            "name": "notes",
            "type": "string"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "feeVault",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "platformConfig",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "platformConfig",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "feeBasisPoints",
            "type": "u16"
          },
          {
            "name": "usdcMint",
            "type": "pubkey"
          },
          {
            "name": "authorizedFeeRecipients",
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "recipientAction",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "add"
          },
          {
            "name": "remove"
          }
        ]
      }
    },
    {
      "name": "revisionCounter",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "type": "pubkey"
          },
          {
            "name": "count",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "revisionRequest",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "type": "pubkey"
          },
          {
            "name": "requester",
            "type": "pubkey"
          },
          {
            "name": "description",
            "type": "string"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "revisionStatus"
              }
            }
          },
          {
            "name": "requestedAt",
            "type": "i64"
          },
          {
            "name": "completedAt",
            "type": {
              "option": "i64"
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "revisionStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "pending"
          },
          {
            "name": "inProgress"
          },
          {
            "name": "completed"
          },
          {
            "name": "rejected"
          }
        ]
      }
    },
    {
      "name": "slotAuction",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "type": "pubkey"
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "title",
            "type": "string"
          },
          {
            "name": "description",
            "type": "string"
          },
          {
            "name": "category",
            "type": "string"
          },
          {
            "name": "basePrice",
            "type": "u64"
          },
          {
            "name": "highestBid",
            "type": "u64"
          },
          {
            "name": "highestBidder",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "bidCount",
            "type": "u32"
          },
          {
            "name": "startsAt",
            "type": "i64"
          },
          {
            "name": "endsAt",
            "type": "i64"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "auctionStatus"
              }
            }
          },
          {
            "name": "escrow",
            "type": "pubkey"
          },
          {
            "name": "nftRequired",
            "type": "bool"
          },
          {
            "name": "nftCollection",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "slotStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "available"
          },
          {
            "name": "auctioning"
          },
          {
            "name": "sold"
          },
          {
            "name": "completed"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "twitterAccount",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "docs": [
              "The wallet that initialized this Twitter account integration"
            ],
            "type": "pubkey"
          },
          {
            "name": "twitterId",
            "docs": [
              "Twitter account identifier (off-chain)"
            ],
            "type": "string"
          },
          {
            "name": "twitterHandle",
            "docs": [
              "Twitter handle (off-chain verification)"
            ],
            "type": "string"
          },
          {
            "name": "requiredApprovals",
            "docs": [
              "Required number of approvals for this account"
            ],
            "type": "u8"
          },
          {
            "name": "isVerified",
            "docs": [
              "Whether the Twitter account is verified with the service"
            ],
            "type": "bool"
          },
          {
            "name": "createdAt",
            "docs": [
              "When this integration was created"
            ],
            "type": "i64"
          },
          {
            "name": "bump",
            "docs": [
              "Bump for PDA derivation"
            ],
            "type": "u8"
          }
        ]
      }
    }
  ]
};
