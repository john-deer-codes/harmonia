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
      "docs": [
        "Activates an auction"
      ],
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
                "path": "auction.slot",
                "account": "slotAuction"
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
      "args": []
    },
    {
      "name": "addAdmin",
      "docs": [
        "Adds an admin to a Twitter account"
      ],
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
      "docs": [
        "Adds a creator to a Twitter account"
      ],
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
          "name": "owner",
          "writable": true,
          "signer": true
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
      "name": "addCreatorToCampaign",
      "docs": [
        "Adds a creator to a campaign"
      ],
      "discriminator": [
        161,
        2,
        246,
        58,
        102,
        30,
        235,
        109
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              },
              {
                "kind": "arg",
                "path": "creatorId"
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
          "name": "creatorWallet"
        },
        {
          "name": "brandWallet",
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
      "docs": [
        "Approves content"
      ],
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
          "writable": true,
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "cancelAuction",
      "docs": [
        "Cancels an auction"
      ],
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
                "path": "auction.slot",
                "account": "slotAuction"
              }
            ]
          }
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
                "path": "slot.twitter_account",
                "account": "contentSlot"
              },
              {
                "kind": "account",
                "path": "slot.slot_time",
                "account": "contentSlot"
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
      "args": []
    },
    {
      "name": "cancelContent",
      "docs": [
        "Cancels content"
      ],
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
          "writable": true,
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "completeRevision",
      "docs": [
        "Completes a revision request"
      ],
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
          "name": "slot",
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
                "path": "slot.twitter_account",
                "account": "contentSlot"
              },
              {
                "kind": "account",
                "path": "slot.slot_time",
                "account": "contentSlot"
              }
            ]
          }
        },
        {
          "name": "auction",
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
          "name": "revisionRequest",
          "writable": true
        },
        {
          "name": "creator",
          "writable": true,
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "confirmDelivery",
      "docs": [
        "Confirms or rejects delivered content"
      ],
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
                "path": "slot.twitter_account",
                "account": "contentSlot"
              },
              {
                "kind": "account",
                "path": "slot.slot_time",
                "account": "contentSlot"
              }
            ]
          }
        },
        {
          "name": "auction",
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
                "path": "auction.slot",
                "account": "slotAuction"
              }
            ]
          }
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
          "name": "winner",
          "writable": true,
          "signer": true
        }
      ],
      "args": [
        {
          "name": "accept",
          "type": "bool"
        }
      ]
    },
    {
      "name": "createAuction",
      "docs": [
        "Creates an auction for a content slot"
      ],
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
                "path": "slot.twitter_account",
                "account": "contentSlot"
              },
              {
                "kind": "account",
                "path": "slot.slot_time",
                "account": "contentSlot"
              }
            ]
          }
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
                  45,
                  116,
                  111,
                  107,
                  101,
                  110,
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
                "path": "auction"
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
          "name": "usdcMint"
        },
        {
          "name": "owner",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "tokenProgram"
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
          "name": "endsAt",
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
      "name": "createCampaignWithEscrow",
      "docs": [
        "Creates a new campaign with initialized escrow"
      ],
      "discriminator": [
        102,
        211,
        162,
        140,
        162,
        180,
        196,
        96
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "arg",
                "path": "campaignId"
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
                  45,
                  116,
                  111,
                  107,
                  101,
                  110,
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
          "name": "brandWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram"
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
          "name": "configHash",
          "type": "string"
        },
        {
          "name": "startDate",
          "type": "i64"
        },
        {
          "name": "endDate",
          "type": "i64"
        },
        {
          "name": "totalBudget",
          "type": "u64"
        }
      ]
    },
    {
      "name": "createContent",
      "docs": [
        "Creates new content for a Twitter account"
      ],
      "discriminator": [
        196,
        78,
        200,
        14,
        158,
        190,
        68,
        223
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
                "path": "author"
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
          "name": "creatorList",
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
          "name": "slot",
          "docs": [
            "Optional slot reference if content is for a specific slot"
          ],
          "optional": true,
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
                "path": "slot.twitter_account",
                "account": "contentSlot"
              },
              {
                "kind": "account",
                "path": "slot.slot_time",
                "account": "contentSlot"
              }
            ]
          }
        },
        {
          "name": "author",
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
          "name": "contentUri",
          "type": "string"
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
      "name": "createSlot",
      "docs": [
        "Creates a new content slot"
      ],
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
                "path": "twitterAccount"
              },
              {
                "kind": "arg",
                "path": "slotTime"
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
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "slotTime",
          "type": "i64"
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
          "name": "historicalEngagement",
          "type": {
            "option": "u32"
          }
        }
      ]
    },
    {
      "name": "deliverContent",
      "docs": [
        "Delivers content for a slot"
      ],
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
          "name": "slot",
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
                "path": "slot.twitter_account",
                "account": "contentSlot"
              },
              {
                "kind": "account",
                "path": "slot.slot_time",
                "account": "contentSlot"
              }
            ]
          }
        },
        {
          "name": "auction",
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
                "path": "auction.slot",
                "account": "slotAuction"
              }
            ]
          }
        },
        {
          "name": "content",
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
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "endAuction",
      "docs": [
        "Ends an auction"
      ],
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
                "path": "auction.slot",
                "account": "slotAuction"
              }
            ]
          }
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
                "path": "slot.twitter_account",
                "account": "contentSlot"
              },
              {
                "kind": "account",
                "path": "slot.slot_time",
                "account": "contentSlot"
              }
            ]
          }
        },
        {
          "name": "escrow",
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
                  45,
                  116,
                  111,
                  107,
                  101,
                  110,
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
                "path": "auction"
              }
            ]
          }
        },
        {
          "name": "ownerTokenAccount",
          "writable": true
        },
        {
          "name": "winningBid",
          "writable": true,
          "optional": true,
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
                "path": "auction.highest_bidder",
                "account": "slotAuction"
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "owner",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": []
    },
    {
      "name": "fileBrandDispute",
      "docs": [
        "Files a dispute by a brand"
      ],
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              },
              {
                "kind": "account",
                "path": "creator_payment.creator_id",
                "account": "creatorPayment"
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              },
              {
                "kind": "account",
                "path": "creator_payment.creator_id",
                "account": "creatorPayment"
              },
              {
                "kind": "arg",
                "path": "disputeId"
              }
            ]
          }
        },
        {
          "name": "brandWallet",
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
          "name": "disputeId",
          "type": "string"
        },
        {
          "name": "evidenceHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "fileCreatorDispute",
      "docs": [
        "Files a dispute by a creator"
      ],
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              },
              {
                "kind": "account",
                "path": "creator_payment.creator_id",
                "account": "creatorPayment"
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              },
              {
                "kind": "account",
                "path": "creator_payment.creator_id",
                "account": "creatorPayment"
              },
              {
                "kind": "arg",
                "path": "disputeId"
              }
            ]
          }
        },
        {
          "name": "brandWallet"
        },
        {
          "name": "creatorWallet",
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
          "name": "disputeId",
          "type": "string"
        },
        {
          "name": "evidenceHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "initializePlatform",
      "docs": [
        "Initializes the platform configuration"
      ],
      "discriminator": [
        119,
        201,
        101,
        45,
        75,
        122,
        89,
        3
      ],
      "accounts": [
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
          "name": "feeVaultTokenAccount",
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
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram"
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
          "name": "feeBasisPoints",
          "type": "u16"
        },
        {
          "name": "minAuctionDuration",
          "type": "u32"
        },
        {
          "name": "maxAuctionDuration",
          "type": "u32"
        },
        {
          "name": "minBidIncrement",
          "type": "u8"
        }
      ]
    },
    {
      "name": "mintSlotNft",
      "docs": [
        "Mints an NFT representing a content slot"
      ],
      "discriminator": [
        34,
        214,
        234,
        29,
        121,
        161,
        136,
        17
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "payer",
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
                "path": "slot.twitter_account",
                "account": "contentSlot"
              },
              {
                "kind": "account",
                "path": "slot.slot_time",
                "account": "contentSlot"
              }
            ]
          }
        },
        {
          "name": "owner",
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
          "name": "brandWallet"
        },
        {
          "name": "mplCoreProgram",
          "docs": [
            "but it will be looked at"
          ],
          "address": "CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "metadataUri",
          "type": "string"
        },
        {
          "name": "name",
          "type": "string"
        },
        {
          "name": "symbol",
          "type": "string"
        }
      ]
    },
    {
      "name": "payBasePayment",
      "docs": [
        "Processes base payment to a creator"
      ],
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              },
              {
                "kind": "account",
                "path": "creator_payment.creator_id",
                "account": "creatorPayment"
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
                  45,
                  116,
                  111,
                  107,
                  101,
                  110,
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
          "name": "creatorTokenAccount",
          "writable": true
        },
        {
          "name": "creatorWallet"
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "payBonus",
      "docs": [
        "Processes bonus payment to a creator"
      ],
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              },
              {
                "kind": "account",
                "path": "creator_payment.creator_id",
                "account": "creatorPayment"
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
                  45,
                  116,
                  111,
                  107,
                  101,
                  110,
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
          "name": "creatorTokenAccount",
          "writable": true
        },
        {
          "name": "creatorWallet"
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "bonusAmount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "placeBid",
      "docs": [
        "Places a bid on an auction"
      ],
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
                "path": "auction.slot",
                "account": "slotAuction"
              }
            ]
          }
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
              },
              {
                "kind": "arg",
                "path": "bidTimestamp"
              }
            ]
          }
        },
        {
          "name": "escrow",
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
                  45,
                  116,
                  111,
                  107,
                  101,
                  110,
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
                "path": "auction"
              }
            ]
          }
        },
        {
          "name": "bidderTokenAccount",
          "writable": true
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
          "name": "feeVaultTokenAccount",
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
              }
            ]
          }
        },
        {
          "name": "previousHighestBid",
          "writable": true,
          "optional": true,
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
                "path": "auction.highest_bidder",
                "account": "slotAuction"
              }
            ]
          }
        },
        {
          "name": "nftTokenAccount",
          "optional": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "bidder",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "tokenProgram"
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
        },
        {
          "name": "bidTimestamp",
          "type": "i64"
        }
      ]
    },
    {
      "name": "processUndelegation",
      "discriminator": [
        196,
        28,
        41,
        206,
        48,
        37,
        51,
        167
      ],
      "accounts": [
        {
          "name": "baseAccount",
          "writable": true
        },
        {
          "name": "buffer"
        },
        {
          "name": "payer",
          "writable": true
        },
        {
          "name": "systemProgram"
        }
      ],
      "args": [
        {
          "name": "accountSeeds",
          "type": {
            "vec": "bytes"
          }
        }
      ]
    },
    {
      "name": "publishContent",
      "docs": [
        "Publishes approved content"
      ],
      "discriminator": [
        41,
        221,
        254,
        187,
        108,
        89,
        149,
        156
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
          "name": "metrics",
          "docs": [
            "Optional metrics account to initialize"
          ],
          "writable": true,
          "optional": true,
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
                  109,
                  101,
                  116,
                  114,
                  105,
                  99,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "content"
              }
            ]
          }
        },
        {
          "name": "publisher",
          "docs": [
            "Publishing authority - likely a system account or verified publisher"
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "reclaimRemainingFunds",
      "docs": [
        "Reclaims remaining funds from a campaign escrow"
      ],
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
                  116,
                  111,
                  107,
                  101,
                  110,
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
          "name": "brandTokenAccount",
          "writable": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "brandWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "refundBid",
      "docs": [
        "Refunds a bid"
      ],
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
                "path": "bid.auction",
                "account": "bid"
              },
              {
                "kind": "account",
                "path": "bidder"
              }
            ]
          }
        },
        {
          "name": "auction",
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
                "path": "auction.slot",
                "account": "slotAuction"
              }
            ]
          }
        },
        {
          "name": "escrow",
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
                  45,
                  116,
                  111,
                  107,
                  101,
                  110,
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
                "path": "auction"
              }
            ]
          }
        },
        {
          "name": "bidderTokenAccount",
          "writable": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "bidder",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": []
    },
    {
      "name": "registerTwitterAccount",
      "docs": [
        "Registers a new Twitter account with the platform"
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
        },
        {
          "name": "requiredApprovals",
          "type": "u8"
        }
      ]
    },
    {
      "name": "rejectContent",
      "docs": [
        "Rejects content with a reason"
      ],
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
          "writable": true,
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
      "docs": [
        "Removes an admin from a Twitter account"
      ],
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
      "docs": [
        "Removes a creator from a Twitter account"
      ],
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
          "name": "owner",
          "writable": true,
          "signer": true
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
      "docs": [
        "Requests a revision for delivered content"
      ],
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
          "name": "slot",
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
                "path": "slot.twitter_account",
                "account": "contentSlot"
              },
              {
                "kind": "account",
                "path": "slot.slot_time",
                "account": "contentSlot"
              }
            ]
          }
        },
        {
          "name": "auction",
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
                "path": "auction.slot",
                "account": "slotAuction"
              }
            ]
          }
        },
        {
          "name": "revisionRequest",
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
                "path": "slot"
              }
            ]
          }
        },
        {
          "name": "content",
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
          "name": "requester",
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
          "name": "description",
          "type": "string"
        },
        {
          "name": "revisionNumber",
          "type": "u8"
        }
      ]
    },
    {
      "name": "resolveDispute",
      "docs": [
        "Resolves a dispute"
      ],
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
                  45,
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "campaign.campaign_id",
                "account": "campaign"
              },
              {
                "kind": "account",
                "path": "creator_payment.creator_id",
                "account": "creatorPayment"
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "dispute.campaign_id",
                "account": "dispute"
              },
              {
                "kind": "account",
                "path": "dispute.creator_id",
                "account": "dispute"
              },
              {
                "kind": "account",
                "path": "dispute.dispute_id",
                "account": "dispute"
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
          "name": "campaignEscrow",
          "docs": [
            "Optional campaign escrow for refunds"
          ],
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
                  45,
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
          "name": "escrowTokenAccount",
          "docs": [
            "Optional escrow token account for refunds"
          ],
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
                  45,
                  116,
                  111,
                  107,
                  101,
                  110,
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
          "name": "recipientTokenAccount",
          "docs": [
            "Optional recipient token account for refunds"
          ],
          "writable": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "brandWallet",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "resolution",
          "type": {
            "defined": {
              "name": "disputeStatus"
            }
          }
        },
        {
          "name": "refundAmount",
          "type": {
            "option": "u64"
          }
        }
      ]
    },
    {
      "name": "respondToDispute",
      "docs": [
        "Adds a response to a dispute"
      ],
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
                "kind": "account",
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
              },
              {
                "kind": "account",
                "path": "dispute.campaign_id",
                "account": "dispute"
              },
              {
                "kind": "account",
                "path": "dispute.creator_id",
                "account": "dispute"
              },
              {
                "kind": "account",
                "path": "dispute.dispute_id",
                "account": "dispute"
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
          "name": "responder",
          "writable": true,
          "signer": true
        }
      ],
      "args": [
        {
          "name": "responseHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "submitContentForApproval",
      "docs": [
        "Submits content for approval"
      ],
      "discriminator": [
        228,
        199,
        233,
        70,
        37,
        64,
        143,
        107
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
          "writable": true,
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "updateCampaignStatus",
      "docs": [
        "Updates the status of a campaign"
      ],
      "discriminator": [
        204,
        222,
        67,
        223,
        112,
        46,
        169,
        217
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
          "name": "brandWallet",
          "writable": true,
          "signer": true
        }
      ],
      "args": [
        {
          "name": "newStatus",
          "type": {
            "defined": {
              "name": "campaignStatus"
            }
          }
        }
      ]
    },
    {
      "name": "updateContentMetrics",
      "docs": [
        "Updates metrics for published content"
      ],
      "discriminator": [
        125,
        219,
        119,
        191,
        76,
        53,
        187,
        215
      ],
      "accounts": [
        {
          "name": "content",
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
          "name": "metrics",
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
                  109,
                  101,
                  116,
                  114,
                  105,
                  99,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "content"
              }
            ]
          }
        },
        {
          "name": "updater",
          "docs": [
            "Metrics updater - likely a system account or analytics service"
          ],
          "signer": true
        }
      ],
      "args": [
        {
          "name": "likes",
          "type": "u32"
        },
        {
          "name": "retweets",
          "type": "u32"
        },
        {
          "name": "replies",
          "type": "u32"
        },
        {
          "name": "quotes",
          "type": "u32"
        },
        {
          "name": "impressions",
          "type": "u32"
        }
      ]
    },
    {
      "name": "updateRequiredApprovals",
      "docs": [
        "Updates the required approvals for a Twitter account"
      ],
      "discriminator": [
        7,
        244,
        62,
        133,
        190,
        146,
        101,
        52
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
          "writable": true,
          "signer": true
        }
      ],
      "args": [
        {
          "name": "newRequiredApprovals",
          "type": "u8"
        }
      ]
    },
    {
      "name": "verifyCampaign",
      "docs": [
        "Verifies a campaign configuration hash"
      ],
      "discriminator": [
        26,
        153,
        246,
        229,
        1,
        243,
        41,
        31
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
                "path": "twitter_account.twitter_id",
                "account": "twitterAccount"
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
          "name": "verifier",
          "docs": [
            "Verifier could be a system account or authorized verifier"
          ],
          "signer": true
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
      "docs": [
        "Verifies a registered Twitter account"
      ],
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
          "name": "authority",
          "signer": true
        }
      ],
      "args": []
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
      "name": "contentMetrics",
      "discriminator": [
        117,
        197,
        238,
        240,
        2,
        147,
        155,
        151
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
      "name": "adminAdded",
      "discriminator": [
        23,
        13,
        37,
        90,
        130,
        53,
        75,
        251
      ]
    },
    {
      "name": "adminRemoved",
      "discriminator": [
        59,
        133,
        36,
        27,
        156,
        79,
        75,
        146
      ]
    },
    {
      "name": "auctionCreated",
      "discriminator": [
        133,
        190,
        194,
        65,
        172,
        0,
        70,
        178
      ]
    },
    {
      "name": "auctionEnded",
      "discriminator": [
        91,
        165,
        139,
        202,
        204,
        215,
        92,
        52
      ]
    },
    {
      "name": "auctionStatusChanged",
      "discriminator": [
        230,
        222,
        135,
        167,
        96,
        224,
        22,
        165
      ]
    },
    {
      "name": "basePaymentProcessed",
      "discriminator": [
        118,
        166,
        135,
        47,
        69,
        105,
        22,
        190
      ]
    },
    {
      "name": "bidPlaced",
      "discriminator": [
        135,
        53,
        176,
        83,
        193,
        69,
        108,
        61
      ]
    },
    {
      "name": "bidRefunded",
      "discriminator": [
        197,
        100,
        31,
        186,
        67,
        28,
        46,
        103
      ]
    },
    {
      "name": "bonusPaymentProcessed",
      "discriminator": [
        165,
        221,
        29,
        41,
        114,
        80,
        149,
        9
      ]
    },
    {
      "name": "brandSpendingUpdated",
      "discriminator": [
        198,
        37,
        40,
        133,
        33,
        117,
        191,
        29
      ]
    },
    {
      "name": "campaignCreated",
      "discriminator": [
        9,
        98,
        69,
        61,
        53,
        131,
        64,
        152
      ]
    },
    {
      "name": "campaignEscrowInitialized",
      "discriminator": [
        233,
        185,
        253,
        60,
        55,
        24,
        15,
        25
      ]
    },
    {
      "name": "campaignStatusChanged",
      "discriminator": [
        29,
        231,
        184,
        247,
        102,
        189,
        130,
        98
      ]
    },
    {
      "name": "contentApproved",
      "discriminator": [
        240,
        90,
        4,
        199,
        45,
        59,
        58,
        252
      ]
    },
    {
      "name": "contentCreated",
      "discriminator": [
        157,
        185,
        30,
        198,
        225,
        95,
        224,
        120
      ]
    },
    {
      "name": "contentDelivered",
      "discriminator": [
        248,
        79,
        98,
        185,
        91,
        7,
        41,
        83
      ]
    },
    {
      "name": "contentPublished",
      "discriminator": [
        0,
        209,
        55,
        24,
        21,
        127,
        152,
        156
      ]
    },
    {
      "name": "contentRejected",
      "discriminator": [
        227,
        244,
        75,
        135,
        99,
        148,
        83,
        13
      ]
    },
    {
      "name": "contentStatusChanged",
      "discriminator": [
        139,
        231,
        189,
        72,
        169,
        53,
        111,
        232
      ]
    },
    {
      "name": "creatorAdded",
      "discriminator": [
        95,
        214,
        107,
        88,
        9,
        31,
        98,
        66
      ]
    },
    {
      "name": "creatorAddedToCampaign",
      "discriminator": [
        68,
        97,
        106,
        225,
        29,
        23,
        197,
        127
      ]
    },
    {
      "name": "creatorPaymentStatusChanged",
      "discriminator": [
        183,
        205,
        131,
        101,
        129,
        233,
        4,
        252
      ]
    },
    {
      "name": "creatorRemoved",
      "discriminator": [
        91,
        61,
        175,
        33,
        126,
        225,
        204,
        76
      ]
    },
    {
      "name": "creatorRevenueUpdated",
      "discriminator": [
        44,
        150,
        105,
        201,
        132,
        53,
        49,
        211
      ]
    },
    {
      "name": "deliveryStatusChanged",
      "discriminator": [
        109,
        161,
        15,
        222,
        27,
        165,
        47,
        206
      ]
    },
    {
      "name": "disputeFiled",
      "discriminator": [
        201,
        119,
        206,
        64,
        219,
        44,
        249,
        153
      ]
    },
    {
      "name": "disputeResolved",
      "discriminator": [
        121,
        64,
        249,
        153,
        139,
        128,
        236,
        187
      ]
    },
    {
      "name": "disputeResponseAdded",
      "discriminator": [
        124,
        42,
        40,
        24,
        124,
        239,
        210,
        62
      ]
    },
    {
      "name": "feeCollected",
      "discriminator": [
        12,
        28,
        17,
        248,
        244,
        36,
        8,
        73
      ]
    },
    {
      "name": "feeRecipientChanged",
      "discriminator": [
        219,
        2,
        90,
        130,
        185,
        40,
        160,
        57
      ]
    },
    {
      "name": "feeWithdrawn",
      "discriminator": [
        167,
        107,
        0,
        35,
        67,
        79,
        125,
        118
      ]
    },
    {
      "name": "paymentProcessed",
      "discriminator": [
        22,
        109,
        191,
        213,
        83,
        63,
        120,
        219
      ]
    },
    {
      "name": "payoutCreated",
      "discriminator": [
        184,
        211,
        145,
        202,
        148,
        195,
        232,
        156
      ]
    },
    {
      "name": "payoutStatusChanged",
      "discriminator": [
        205,
        136,
        124,
        102,
        54,
        200,
        8,
        38
      ]
    },
    {
      "name": "platformInitialized",
      "discriminator": [
        16,
        222,
        212,
        5,
        213,
        140,
        112,
        162
      ]
    },
    {
      "name": "remainingFundsReclaimed",
      "discriminator": [
        28,
        68,
        66,
        45,
        247,
        130,
        119,
        195
      ]
    },
    {
      "name": "revisionRequested",
      "discriminator": [
        14,
        182,
        180,
        102,
        103,
        151,
        201,
        29
      ]
    },
    {
      "name": "revisionStatusChanged",
      "discriminator": [
        171,
        94,
        196,
        235,
        194,
        167,
        146,
        122
      ]
    },
    {
      "name": "slotAddedToCampaign",
      "discriminator": [
        130,
        235,
        251,
        49,
        141,
        18,
        229,
        8
      ]
    },
    {
      "name": "slotCreated",
      "discriminator": [
        197,
        65,
        108,
        214,
        61,
        146,
        184,
        122
      ]
    },
    {
      "name": "slotNftMinted",
      "discriminator": [
        94,
        145,
        244,
        100,
        17,
        162,
        87,
        6
      ]
    },
    {
      "name": "slotStatusChanged",
      "discriminator": [
        136,
        170,
        169,
        232,
        41,
        63,
        215,
        243
      ]
    },
    {
      "name": "transactionRecorded",
      "discriminator": [
        230,
        239,
        28,
        0,
        64,
        176,
        105,
        195
      ]
    },
    {
      "name": "twitterAccountRegistered",
      "discriminator": [
        28,
        18,
        175,
        52,
        188,
        179,
        55,
        184
      ]
    },
    {
      "name": "twitterAccountVerified",
      "discriminator": [
        46,
        123,
        54,
        156,
        248,
        190,
        130,
        181
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "unauthorized",
      "msg": "Not authorized"
    },
    {
      "code": 6001,
      "name": "calculationError",
      "msg": "Calculation error or overflow"
    },
    {
      "code": 6002,
      "name": "twitterAccountNotVerified",
      "msg": "Twitter account not verified"
    },
    {
      "code": 6003,
      "name": "twitterAccountAlreadyVerified",
      "msg": "Twitter account already verified"
    },
    {
      "code": 6004,
      "name": "invalidTwitterHandle",
      "msg": "Invalid Twitter handle format"
    },
    {
      "code": 6005,
      "name": "invalidTwitterId",
      "msg": "Invalid Twitter ID format"
    },
    {
      "code": 6006,
      "name": "invalidTwitterAccount",
      "msg": "Invalid Twitter account"
    },
    {
      "code": 6007,
      "name": "adminAlreadyExists",
      "msg": "Admin already exists"
    },
    {
      "code": 6008,
      "name": "adminDoesNotExist",
      "msg": "Admin does not exist"
    },
    {
      "code": 6009,
      "name": "cannotRemoveLastAdmin",
      "msg": "Cannot remove last admin"
    },
    {
      "code": 6010,
      "name": "maxAdminsReached",
      "msg": "Maximum number of admins reached"
    },
    {
      "code": 6011,
      "name": "invalidRequiredApprovals",
      "msg": "Invalid required approvals"
    },
    {
      "code": 6012,
      "name": "creatorAlreadyExists",
      "msg": "Creator already exists"
    },
    {
      "code": 6013,
      "name": "creatorDoesNotExist",
      "msg": "Creator does not exist"
    },
    {
      "code": 6014,
      "name": "maxCreatorsReached",
      "msg": "Maximum number of creators reached"
    },
    {
      "code": 6015,
      "name": "invalidCreatorId",
      "msg": "Invalid creator ID"
    },
    {
      "code": 6016,
      "name": "invalidContentStatus",
      "msg": "Invalid content status for operation"
    },
    {
      "code": 6017,
      "name": "alreadyApproved",
      "msg": "Content already approved by this admin"
    },
    {
      "code": 6018,
      "name": "contentInTerminalState",
      "msg": "Content is in terminal state"
    },
    {
      "code": 6019,
      "name": "invalidStateTransition",
      "msg": "Invalid state transition"
    },
    {
      "code": 6020,
      "name": "insufficientApprovals",
      "msg": "Insufficient approvals"
    },
    {
      "code": 6021,
      "name": "invalidContentHash",
      "msg": "Invalid content hash"
    },
    {
      "code": 6022,
      "name": "contentTooLong",
      "msg": "Content too long"
    },
    {
      "code": 6023,
      "name": "threadTooLong",
      "msg": "Thread too long"
    },
    {
      "code": 6024,
      "name": "invalidScheduleTime",
      "msg": "Invalid scheduling time"
    },
    {
      "code": 6025,
      "name": "scheduleTimeRequired",
      "msg": "Schedule time required"
    },
    {
      "code": 6026,
      "name": "scheduleTimeInPast",
      "msg": "Schedule time in past"
    },
    {
      "code": 6027,
      "name": "slotNotAvailable",
      "msg": "Slot not available"
    },
    {
      "code": 6028,
      "name": "invalidSlotStatus",
      "msg": "Invalid slot status"
    },
    {
      "code": 6029,
      "name": "slotTimeInPast",
      "msg": "Slot time in past"
    },
    {
      "code": 6030,
      "name": "invalidSlotTime",
      "msg": "Invalid slot time format"
    },
    {
      "code": 6031,
      "name": "slotNotAuctioning",
      "msg": "Slot not auctioning"
    },
    {
      "code": 6032,
      "name": "slotNotSold",
      "msg": "Slot not sold"
    },
    {
      "code": 6033,
      "name": "auctionNotStarted",
      "msg": "Auction has not started yet"
    },
    {
      "code": 6034,
      "name": "auctionAlreadyStarted",
      "msg": "Auction has already started"
    },
    {
      "code": 6035,
      "name": "auctionEnded",
      "msg": "Auction has already ended"
    },
    {
      "code": 6036,
      "name": "auctionNotActive",
      "msg": "Auction is not active"
    },
    {
      "code": 6037,
      "name": "auctionNotEnded",
      "msg": "Auction has not ended yet"
    },
    {
      "code": 6038,
      "name": "bidTooLow",
      "msg": "Bid is too low"
    },
    {
      "code": 6039,
      "name": "invalidAuctionParameters",
      "msg": "Invalid auction parameters"
    },
    {
      "code": 6040,
      "name": "invalidAuctionStatus",
      "msg": "Invalid auction status"
    },
    {
      "code": 6041,
      "name": "cannotCancelAuction",
      "msg": "Cannot cancel auction"
    },
    {
      "code": 6042,
      "name": "invalidTimeframe",
      "msg": "Invalid timeframe"
    },
    {
      "code": 6043,
      "name": "invalidFeeBasisPoints",
      "msg": "Invalid fee basis points"
    },
    {
      "code": 6044,
      "name": "invalidBidStatus",
      "msg": "Invalid bid status"
    },
    {
      "code": 6045,
      "name": "maxRevisionsReached",
      "msg": "Maximum number of revisions already used"
    },
    {
      "code": 6046,
      "name": "revisionNotPending",
      "msg": "Revision not pending"
    },
    {
      "code": 6047,
      "name": "revisionNotInProgress",
      "msg": "Revision not in progress"
    },
    {
      "code": 6048,
      "name": "invalidRevisionDescription",
      "msg": "Invalid revision description"
    },
    {
      "code": 6049,
      "name": "invalidRevisionNumber",
      "msg": "Invalid revision number"
    },
    {
      "code": 6050,
      "name": "invalidDeliveryStatus",
      "msg": "Invalid delivery status"
    },
    {
      "code": 6051,
      "name": "insufficientFunds",
      "msg": "Insufficient funds in escrow"
    },
    {
      "code": 6052,
      "name": "paymentAlreadyProcessed",
      "msg": "Payment already processed"
    },
    {
      "code": 6053,
      "name": "basePaymentNotProcessed",
      "msg": "Base payment not processed yet"
    },
    {
      "code": 6054,
      "name": "invalidCreatorTokenAccount",
      "msg": "Invalid creator token account"
    },
    {
      "code": 6055,
      "name": "invalidBrandTokenAccount",
      "msg": "Invalid brand token account"
    },
    {
      "code": 6056,
      "name": "bonusExceedsMaximum",
      "msg": "Bonus amount exceeds maximum"
    },
    {
      "code": 6057,
      "name": "noFundsToReclaim",
      "msg": "No funds to reclaim"
    },
    {
      "code": 6058,
      "name": "insufficientFundsForRefund",
      "msg": "Insufficient funds for refund"
    },
    {
      "code": 6059,
      "name": "unauthorizedRecipient",
      "msg": "Recipient not authorized to receive fees"
    },
    {
      "code": 6060,
      "name": "noAuthorizedRecipients",
      "msg": "No authorized fee recipients provided"
    },
    {
      "code": 6061,
      "name": "bidAlreadyRefunded",
      "msg": "Bid already refunded"
    },
    {
      "code": 6062,
      "name": "insufficientBalance",
      "msg": "Insufficient token balance"
    },
    {
      "code": 6063,
      "name": "invalidTokenAccount",
      "msg": "Invalid token account"
    },
    {
      "code": 6064,
      "name": "invalidPayoutStatus",
      "msg": "Invalid payout status"
    },
    {
      "code": 6065,
      "name": "invalidPayoutAmount",
      "msg": "Invalid payout amount"
    },
    {
      "code": 6066,
      "name": "nftRequirementNotMet",
      "msg": "Required NFT not owned by bidder"
    },
    {
      "code": 6067,
      "name": "campaignAlreadyExists",
      "msg": "Campaign already exists"
    },
    {
      "code": 6068,
      "name": "campaignNotActive",
      "msg": "Campaign is not active"
    },
    {
      "code": 6069,
      "name": "campaignAlreadyCompleted",
      "msg": "Campaign already completed"
    },
    {
      "code": 6070,
      "name": "campaignAlreadyCancelled",
      "msg": "Campaign already cancelled"
    },
    {
      "code": 6071,
      "name": "campaignHashMismatch",
      "msg": "Campaign hash mismatch"
    },
    {
      "code": 6072,
      "name": "invalidCampaignParameters",
      "msg": "Invalid campaign parameters"
    },
    {
      "code": 6073,
      "name": "invalidCampaignStatus",
      "msg": "Invalid campaign status"
    },
    {
      "code": 6074,
      "name": "disputeNotInFiledState",
      "msg": "Dispute is not in FILED state"
    },
    {
      "code": 6075,
      "name": "disputeNotUnderReview",
      "msg": "Dispute is not under review"
    },
    {
      "code": 6076,
      "name": "invalidResolution",
      "msg": "Invalid resolution type"
    },
    {
      "code": 6077,
      "name": "invalidBrandWallet",
      "msg": "Invalid brand wallet"
    },
    {
      "code": 6078,
      "name": "invalidCreatorWallet",
      "msg": "Invalid creator wallet"
    },
    {
      "code": 6079,
      "name": "invalidDisputeId",
      "msg": "Invalid dispute ID"
    },
    {
      "code": 6080,
      "name": "tooManyRequests",
      "msg": "Too many requests"
    }
  ],
  "types": [
    {
      "name": "adminAdded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "type": "pubkey"
          },
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "addedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "adminList",
      "docs": [
        "Admins who can approve content for a Twitter account"
      ],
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
      "name": "adminRemoved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "type": "pubkey"
          },
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "removedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "auctionCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "type": "pubkey"
          },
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
            "name": "basePrice",
            "type": "u64"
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
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "auctionEnded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "type": "pubkey"
          },
          {
            "name": "slot",
            "type": "pubkey"
          },
          {
            "name": "winner",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "winningBid",
            "type": "u64"
          },
          {
            "name": "bidCount",
            "type": "u32"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "auctionStatus",
      "docs": [
        "Current status of an auction"
      ],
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
      "name": "auctionStatusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "type": "pubkey"
          },
          {
            "name": "slot",
            "type": "pubkey"
          },
          {
            "name": "oldStatus",
            "type": {
              "defined": {
                "name": "auctionStatus"
              }
            }
          },
          {
            "name": "newStatus",
            "type": {
              "defined": {
                "name": "auctionStatus"
              }
            }
          },
          {
            "name": "changedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "basePaymentProcessed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creatorPayment",
            "type": "pubkey"
          },
          {
            "name": "campaign",
            "type": "pubkey"
          },
          {
            "name": "creatorWallet",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "bid",
      "docs": [
        "A bid on an auction"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "docs": [
              "Auction being bid on"
            ],
            "type": "pubkey"
          },
          {
            "name": "bidder",
            "docs": [
              "Bidder wallet address"
            ],
            "type": "pubkey"
          },
          {
            "name": "amount",
            "docs": [
              "Bid amount in USDC (lamports)"
            ],
            "type": "u64"
          },
          {
            "name": "timestamp",
            "docs": [
              "When bid was placed"
            ],
            "type": "i64"
          },
          {
            "name": "status",
            "docs": [
              "Current bid status"
            ],
            "type": {
              "defined": {
                "name": "bidStatus"
              }
            }
          },
          {
            "name": "feePaid",
            "docs": [
              "Platform fee paid with this bid"
            ],
            "type": "u64"
          },
          {
            "name": "slot",
            "docs": [
              "Associated slot"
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
      "name": "bidPlaced",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "type": "pubkey"
          },
          {
            "name": "slot",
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
            "name": "feeAmount",
            "type": "u64"
          },
          {
            "name": "previousBid",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "bidRefunded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "auction",
            "type": "pubkey"
          },
          {
            "name": "slot",
            "type": "pubkey"
          },
          {
            "name": "bid",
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
          }
        ]
      }
    },
    {
      "name": "bidStatus",
      "docs": [
        "Status of a bid"
      ],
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
      "name": "bonusPaymentProcessed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creatorPayment",
            "type": "pubkey"
          },
          {
            "name": "campaign",
            "type": "pubkey"
          },
          {
            "name": "creatorWallet",
            "type": "pubkey"
          },
          {
            "name": "bonusAmount",
            "type": "u64"
          },
          {
            "name": "totalBonusPaid",
            "type": "u64"
          },
          {
            "name": "maxBonus",
            "type": "u64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "brandSpendingUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "brandSpending",
            "type": "pubkey"
          },
          {
            "name": "brand",
            "type": "pubkey"
          },
          {
            "name": "totalSpent",
            "type": "u64"
          },
          {
            "name": "campaignSpent",
            "type": "u64"
          },
          {
            "name": "auctionSpent",
            "type": "u64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "campaign",
      "docs": [
        "Campaign verification data"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "docs": [
              "Twitter account this campaign belongs to"
            ],
            "type": "pubkey"
          },
          {
            "name": "campaignId",
            "docs": [
              "Unique campaign identifier (matches off-chain database ID)"
            ],
            "type": "string"
          },
          {
            "name": "configHash",
            "docs": [
              "SHA-256 hash of campaign configuration"
            ],
            "type": "string"
          },
          {
            "name": "creationTimestamp",
            "docs": [
              "Campaign creation timestamp"
            ],
            "type": "i64"
          },
          {
            "name": "startDate",
            "docs": [
              "Campaign start date"
            ],
            "type": "i64"
          },
          {
            "name": "endDate",
            "docs": [
              "Campaign end date"
            ],
            "type": "i64"
          },
          {
            "name": "status",
            "docs": [
              "Current campaign status"
            ],
            "type": {
              "defined": {
                "name": "campaignStatus"
              }
            }
          },
          {
            "name": "escrow",
            "docs": [
              "Associated escrow account"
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
      "name": "campaignCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaign",
            "type": "pubkey"
          },
          {
            "name": "campaignId",
            "type": "string"
          },
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "brandWallet",
            "type": "pubkey"
          },
          {
            "name": "startDate",
            "type": "i64"
          },
          {
            "name": "endDate",
            "type": "i64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "campaignEscrow",
      "docs": [
        "Campaign escrow to manage funds"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaign",
            "docs": [
              "Reference to campaign"
            ],
            "type": "pubkey"
          },
          {
            "name": "campaignId",
            "docs": [
              "Unique campaign identifier"
            ],
            "type": "string"
          },
          {
            "name": "totalFunds",
            "docs": [
              "Total funds allocated (USDC in lamports)"
            ],
            "type": "u64"
          },
          {
            "name": "brandWallet",
            "docs": [
              "Brand wallet address"
            ],
            "type": "pubkey"
          },
          {
            "name": "remainingFunds",
            "docs": [
              "Remaining funds"
            ],
            "type": "u64"
          },
          {
            "name": "tokenAccount",
            "docs": [
              "USDC token account"
            ],
            "type": "pubkey"
          },
          {
            "name": "creationTimestamp",
            "docs": [
              "Creation timestamp"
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
      "name": "campaignEscrowInitialized",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaign",
            "type": "pubkey"
          },
          {
            "name": "escrow",
            "type": "pubkey"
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
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "campaignStatus",
      "docs": [
        "Status of a brand campaign"
      ],
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "active"
          },
          {
            "name": "paused"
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
      "name": "campaignStatusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaign",
            "type": "pubkey"
          },
          {
            "name": "oldStatus",
            "type": {
              "defined": {
                "name": "campaignStatus"
              }
            }
          },
          {
            "name": "newStatus",
            "type": {
              "defined": {
                "name": "campaignStatus"
              }
            }
          },
          {
            "name": "changedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "content",
      "docs": [
        "Content for a Twitter account"
      ],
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
            "name": "contentUri",
            "docs": [
              "URI to the content (IPFS, Arweave, etc.)"
            ],
            "type": "string"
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
              "List of admin approvals (pubkeys)"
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
            "name": "slot",
            "docs": [
              "Associated slot if this content is from an auction"
            ],
            "type": {
              "option": "pubkey"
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
      "name": "contentApproved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "content",
            "type": "pubkey"
          },
          {
            "name": "approvedBy",
            "type": "pubkey"
          },
          {
            "name": "approvalCount",
            "type": "u8"
          },
          {
            "name": "requiredApprovals",
            "type": "u8"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "contentCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "content",
            "type": "pubkey"
          },
          {
            "name": "twitterAccount",
            "type": "pubkey"
          },
          {
            "name": "author",
            "type": "pubkey"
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
            "name": "slot",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "contentDelivered",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "delivery",
            "type": "pubkey"
          },
          {
            "name": "slot",
            "type": "pubkey"
          },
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
            "name": "content",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "contentDelivery",
      "docs": [
        "Content delivery for a sold slot"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "docs": [
              "The slot this delivery is for"
            ],
            "type": "pubkey"
          },
          {
            "name": "auction",
            "docs": [
              "Auction that sold this slot"
            ],
            "type": "pubkey"
          },
          {
            "name": "creator",
            "docs": [
              "Content creator"
            ],
            "type": "pubkey"
          },
          {
            "name": "winner",
            "docs": [
              "Auction winner/buyer"
            ],
            "type": "pubkey"
          },
          {
            "name": "content",
            "docs": [
              "Reference to the content account"
            ],
            "type": "pubkey"
          },
          {
            "name": "status",
            "docs": [
              "Current delivery status"
            ],
            "type": {
              "defined": {
                "name": "deliveryStatus"
              }
            }
          },
          {
            "name": "submittedAt",
            "docs": [
              "When content was submitted"
            ],
            "type": {
              "option": "i64"
            }
          },
          {
            "name": "resolvedAt",
            "docs": [
              "When delivery was resolved (accepted/rejected)"
            ],
            "type": {
              "option": "i64"
            }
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
      "name": "contentMetrics",
      "docs": [
        "Metrics for published content"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "content",
            "docs": [
              "Reference to the content"
            ],
            "type": "pubkey"
          },
          {
            "name": "likes",
            "docs": [
              "Number of likes/favorites"
            ],
            "type": "u32"
          },
          {
            "name": "retweets",
            "docs": [
              "Number of retweets/shares"
            ],
            "type": "u32"
          },
          {
            "name": "replies",
            "docs": [
              "Number of replies/comments"
            ],
            "type": "u32"
          },
          {
            "name": "quotes",
            "docs": [
              "Number of quote tweets"
            ],
            "type": "u32"
          },
          {
            "name": "impressions",
            "docs": [
              "Impressions count"
            ],
            "type": "u32"
          },
          {
            "name": "updatedAt",
            "docs": [
              "When metrics were last updated"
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
      "name": "contentPublished",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "content",
            "type": "pubkey"
          },
          {
            "name": "twitterAccount",
            "type": "pubkey"
          },
          {
            "name": "author",
            "type": "pubkey"
          },
          {
            "name": "publishedAt",
            "type": "i64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "contentRejected",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "content",
            "type": "pubkey"
          },
          {
            "name": "rejectedBy",
            "type": "pubkey"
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
      "name": "contentSlot",
      "docs": [
        "Content slot representing a timeslot for posting"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "docs": [
              "Twitter account this slot belongs to"
            ],
            "type": "pubkey"
          },
          {
            "name": "owner",
            "docs": [
              "Slot creator/owner"
            ],
            "type": "pubkey"
          },
          {
            "name": "slotTime",
            "docs": [
              "Unix timestamp of slot date"
            ],
            "type": "i64"
          },
          {
            "name": "expectedEngagement",
            "docs": [
              "Time (e.g., \"15:00 UTC\")",
              "Expected engagement rate in basis points (e.g., 550 = 5.5%)"
            ],
            "type": "u16"
          },
          {
            "name": "maxRevisions",
            "docs": [
              "Maximum number of revisions allowed"
            ],
            "type": "u8"
          },
          {
            "name": "status",
            "docs": [
              "Current slot status"
            ],
            "type": {
              "defined": {
                "name": "slotStatus"
              }
            }
          },
          {
            "name": "historicalEngagement",
            "docs": [
              "Metrics from previous posts (avg likes, retweets, etc.)"
            ],
            "type": {
              "option": "u32"
            }
          },
          {
            "name": "campaign",
            "docs": [
              "If slot is part of a campaign"
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "currentAuction",
            "docs": [
              "Current or last auction for this slot"
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "createdAt",
            "docs": [
              "When the slot was created"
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
      "name": "contentStatus",
      "docs": [
        "Status of content in workflow"
      ],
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
      "name": "contentStatusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "content",
            "type": "pubkey"
          },
          {
            "name": "oldStatus",
            "type": {
              "defined": {
                "name": "contentStatus"
              }
            }
          },
          {
            "name": "newStatus",
            "type": {
              "defined": {
                "name": "contentStatus"
              }
            }
          },
          {
            "name": "changedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "contentType",
      "docs": [
        "Type of content being created"
      ],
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
      "name": "creatorAdded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "type": "pubkey"
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "addedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "creatorAddedToCampaign",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaign",
            "type": "pubkey"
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
            "name": "basePayment",
            "type": "u64"
          },
          {
            "name": "maxBonus",
            "type": "u64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "creatorList",
      "docs": [
        "Creators who can submit content for a Twitter account"
      ],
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
      "docs": [
        "Creator payment data"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaign",
            "docs": [
              "Reference to campaign"
            ],
            "type": "pubkey"
          },
          {
            "name": "campaignId",
            "docs": [
              "Campaign ID"
            ],
            "type": "string"
          },
          {
            "name": "creatorId",
            "docs": [
              "Creator ID/identifier"
            ],
            "type": "string"
          },
          {
            "name": "creatorWallet",
            "docs": [
              "Creator wallet address"
            ],
            "type": "pubkey"
          },
          {
            "name": "basePaymentAmount",
            "docs": [
              "Base payment amount"
            ],
            "type": "u64"
          },
          {
            "name": "basePaymentPaid",
            "docs": [
              "Whether base payment has been paid"
            ],
            "type": "bool"
          },
          {
            "name": "maxBonusAmount",
            "docs": [
              "Maximum bonus amount"
            ],
            "type": "u64"
          },
          {
            "name": "bonusPaidAmount",
            "docs": [
              "Total bonus paid so far"
            ],
            "type": "u64"
          },
          {
            "name": "paymentStatus",
            "docs": [
              "Current payment status"
            ],
            "type": {
              "defined": {
                "name": "paymentStatus"
              }
            }
          },
          {
            "name": "lastPaymentTimestamp",
            "docs": [
              "Last payment timestamp"
            ],
            "type": {
              "option": "i64"
            }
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
      "name": "creatorPaymentStatusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creatorPayment",
            "type": "pubkey"
          },
          {
            "name": "oldStatus",
            "type": {
              "defined": {
                "name": "paymentStatus"
              }
            }
          },
          {
            "name": "newStatus",
            "type": {
              "defined": {
                "name": "paymentStatus"
              }
            }
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "creatorRemoved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "type": "pubkey"
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "removedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "creatorRevenueUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creatorRevenue",
            "type": "pubkey"
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "totalRevenue",
            "type": "u64"
          },
          {
            "name": "campaignRevenue",
            "type": "u64"
          },
          {
            "name": "auctionRevenue",
            "type": "u64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "deliveryStatus",
      "docs": [
        "Status of content delivery"
      ],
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
      "name": "deliveryStatusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "delivery",
            "type": "pubkey"
          },
          {
            "name": "oldStatus",
            "type": {
              "defined": {
                "name": "deliveryStatus"
              }
            }
          },
          {
            "name": "newStatus",
            "type": {
              "defined": {
                "name": "deliveryStatus"
              }
            }
          },
          {
            "name": "changedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "dispute",
      "docs": [
        "Campaign dispute information"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaign",
            "docs": [
              "Reference to campaign"
            ],
            "type": "pubkey"
          },
          {
            "name": "campaignId",
            "docs": [
              "Campaign ID"
            ],
            "type": "string"
          },
          {
            "name": "creatorId",
            "docs": [
              "Creator ID"
            ],
            "type": "string"
          },
          {
            "name": "disputeId",
            "docs": [
              "Unique dispute ID"
            ],
            "type": "string"
          },
          {
            "name": "brandWallet",
            "docs": [
              "Brand wallet address"
            ],
            "type": "pubkey"
          },
          {
            "name": "creatorWallet",
            "docs": [
              "Creator wallet address"
            ],
            "type": "pubkey"
          },
          {
            "name": "initiatedBy",
            "docs": [
              "Who initiated the dispute"
            ],
            "type": {
              "defined": {
                "name": "disputeInitiator"
              }
            }
          },
          {
            "name": "status",
            "docs": [
              "Current dispute status"
            ],
            "type": {
              "defined": {
                "name": "disputeStatus"
              }
            }
          },
          {
            "name": "brandEvidenceHash",
            "docs": [
              "Brand's evidence hash"
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "creatorEvidenceHash",
            "docs": [
              "Creator's evidence hash"
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "creationTimestamp",
            "docs": [
              "Dispute creation timestamp"
            ],
            "type": "i64"
          },
          {
            "name": "resolutionTimestamp",
            "docs": [
              "Resolution timestamp (if resolved)"
            ],
            "type": {
              "option": "i64"
            }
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
      "name": "disputeFiled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "dispute",
            "type": "pubkey"
          },
          {
            "name": "campaign",
            "type": "pubkey"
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
            "name": "initiatedBy",
            "type": {
              "defined": {
                "name": "disputeInitiator"
              }
            }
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
      "name": "disputeInitiator",
      "docs": [
        "Who initiated the dispute"
      ],
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "brand"
          },
          {
            "name": "creator"
          }
        ]
      }
    },
    {
      "name": "disputeResolved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "dispute",
            "type": "pubkey"
          },
          {
            "name": "resolution",
            "type": {
              "defined": {
                "name": "disputeStatus"
              }
            }
          },
          {
            "name": "refundAmount",
            "type": {
              "option": "u64"
            }
          },
          {
            "name": "refundRecipient",
            "type": {
              "option": "pubkey"
            }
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
      "name": "disputeResponseAdded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "dispute",
            "type": "pubkey"
          },
          {
            "name": "responder",
            "type": "pubkey"
          },
          {
            "name": "responderType",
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
      "name": "disputeStatus",
      "docs": [
        "Status of a dispute"
      ],
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "filed"
          },
          {
            "name": "underReview"
          },
          {
            "name": "resolvedBrandFavor"
          },
          {
            "name": "resolvedCreatorFavor"
          },
          {
            "name": "resolvedSplit"
          }
        ]
      }
    },
    {
      "name": "feeCollected",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "feeVault",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "from",
            "type": "pubkey"
          },
          {
            "name": "sourceType",
            "type": "string"
          },
          {
            "name": "source",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "feeRecipientChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "platformConfig",
            "type": "pubkey"
          },
          {
            "name": "recipient",
            "type": "pubkey"
          },
          {
            "name": "action",
            "type": "string"
          },
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "feeWithdrawn",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "feeVault",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "recipient",
            "type": "pubkey"
          },
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "paymentProcessed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "paymentType",
            "type": "string"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "sender",
            "type": "pubkey"
          },
          {
            "name": "recipient",
            "type": "pubkey"
          },
          {
            "name": "campaign",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "slot",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "auction",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "paymentStatus",
      "docs": [
        "Payment status for creator payments"
      ],
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "pending"
          },
          {
            "name": "basePaid"
          },
          {
            "name": "bonusPaid"
          },
          {
            "name": "completed"
          }
        ]
      }
    },
    {
      "name": "payoutCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "payout",
            "type": "pubkey"
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "campaign",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "slot",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "auction",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "contentDelivery",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "payoutStatus",
      "docs": [
        "Status of a payout"
      ],
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "pending"
          },
          {
            "name": "approved"
          },
          {
            "name": "processed"
          },
          {
            "name": "failed"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "payoutStatusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "payout",
            "type": "pubkey"
          },
          {
            "name": "oldStatus",
            "type": {
              "defined": {
                "name": "payoutStatus"
              }
            }
          },
          {
            "name": "newStatus",
            "type": {
              "defined": {
                "name": "payoutStatus"
              }
            }
          },
          {
            "name": "changedBy",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "platformConfig",
      "docs": [
        "Platform configuration"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "docs": [
              "Platform admin authority"
            ],
            "type": "pubkey"
          },
          {
            "name": "feeBasisPoints",
            "docs": [
              "Platform fee basis points (e.g., 250 = 2.5%)"
            ],
            "type": "u16"
          },
          {
            "name": "usdcMint",
            "docs": [
              "USDC token mint address"
            ],
            "type": "pubkey"
          },
          {
            "name": "authorizedFeeRecipients",
            "docs": [
              "List of authorized fee recipients"
            ],
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "minAuctionDuration",
            "docs": [
              "Minimum auction duration in seconds"
            ],
            "type": "u32"
          },
          {
            "name": "maxAuctionDuration",
            "docs": [
              "Maximum auction duration in seconds"
            ],
            "type": "u32"
          },
          {
            "name": "minBidIncrement",
            "docs": [
              "Minimum bid increment percentage (e.g., 5 = 5%)"
            ],
            "type": "u8"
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
      "name": "platformInitialized",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "platformConfig",
            "type": "pubkey"
          },
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "feeBasisPoints",
            "type": "u16"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "remainingFundsReclaimed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaign",
            "type": "pubkey"
          },
          {
            "name": "brandWallet",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "revisionCounter",
      "docs": [
        "Counter for revision requests"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "docs": [
              "Slot this counter belongs to"
            ],
            "type": "pubkey"
          },
          {
            "name": "count",
            "docs": [
              "Number of revisions made"
            ],
            "type": "u8"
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
      "name": "revisionRequest",
      "docs": [
        "Revision request for a content delivery"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "docs": [
              "Slot being revised"
            ],
            "type": "pubkey"
          },
          {
            "name": "auction",
            "docs": [
              "Auction related to this revision"
            ],
            "type": "pubkey"
          },
          {
            "name": "requester",
            "docs": [
              "Who requested the revision"
            ],
            "type": "pubkey"
          },
          {
            "name": "description",
            "docs": [
              "Revision description/details"
            ],
            "type": "string"
          },
          {
            "name": "revisionStatus",
            "docs": [
              "Current revision status"
            ],
            "type": {
              "defined": {
                "name": "revisionStatus"
              }
            }
          },
          {
            "name": "requestedAt",
            "docs": [
              "When revision was requested"
            ],
            "type": "i64"
          },
          {
            "name": "completedAt",
            "docs": [
              "When revision was completed (if applicable)"
            ],
            "type": {
              "option": "i64"
            }
          },
          {
            "name": "content",
            "docs": [
              "Reference to the content being revised"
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
      "name": "revisionRequested",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "revision",
            "type": "pubkey"
          },
          {
            "name": "slot",
            "type": "pubkey"
          },
          {
            "name": "auction",
            "type": "pubkey"
          },
          {
            "name": "requester",
            "type": "pubkey"
          },
          {
            "name": "content",
            "type": "pubkey"
          },
          {
            "name": "revisionCount",
            "type": "u8"
          },
          {
            "name": "maxRevisions",
            "type": "u8"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "revisionStatus",
      "docs": [
        "Status of a revision request"
      ],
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
      "name": "revisionStatusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "revision",
            "type": "pubkey"
          },
          {
            "name": "oldStatus",
            "type": {
              "defined": {
                "name": "revisionStatus"
              }
            }
          },
          {
            "name": "newStatus",
            "type": {
              "defined": {
                "name": "revisionStatus"
              }
            }
          },
          {
            "name": "changedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "slotAddedToCampaign",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "campaign",
            "type": "pubkey"
          },
          {
            "name": "slot",
            "type": "pubkey"
          },
          {
            "name": "relationshipType",
            "type": "string"
          },
          {
            "name": "creatorPayment",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "auction",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "slotAuction",
      "docs": [
        "An auction for a content slot"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "docs": [
              "Content slot being auctioned"
            ],
            "type": "pubkey"
          },
          {
            "name": "creator",
            "docs": [
              "Slot owner/creator"
            ],
            "type": "pubkey"
          },
          {
            "name": "configHash",
            "type": "string"
          },
          {
            "name": "basePrice",
            "docs": [
              "Minimum bid price in USDC (lamports)"
            ],
            "type": "u64"
          },
          {
            "name": "highestBid",
            "docs": [
              "Current highest bid amount"
            ],
            "type": "u64"
          },
          {
            "name": "highestBidder",
            "docs": [
              "Current highest bidder (if any)"
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "bidCount",
            "docs": [
              "Number of bids placed"
            ],
            "type": "u32"
          },
          {
            "name": "startsAt",
            "docs": [
              "Auction start timestamp"
            ],
            "type": "i64"
          },
          {
            "name": "endsAt",
            "docs": [
              "Auction end timestamp"
            ],
            "type": "i64"
          },
          {
            "name": "status",
            "docs": [
              "Current auction status"
            ],
            "type": {
              "defined": {
                "name": "auctionStatus"
              }
            }
          },
          {
            "name": "escrow",
            "docs": [
              "USDC token account for bid escrow"
            ],
            "type": "pubkey"
          },
          {
            "name": "nftRequired",
            "docs": [
              "Whether NFT ownership is required to bid"
            ],
            "type": "bool"
          },
          {
            "name": "nftCollection",
            "docs": [
              "Required NFT collection (if any)"
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "feeBasisPoints",
            "docs": [
              "Platform fee basis points charged (e.g., 250 = 2.5%)"
            ],
            "type": "u16"
          },
          {
            "name": "createdAt",
            "docs": [
              "When the auction was created"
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
      "name": "slotCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "type": "pubkey"
          },
          {
            "name": "twitterAccount",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "slotTime",
            "type": "i64"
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
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "slotNftMinted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "type": "pubkey"
          },
          {
            "name": "nft",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "slotStatus",
      "docs": [
        "Status of a content slot"
      ],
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
      "name": "slotStatusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "type": "pubkey"
          },
          {
            "name": "oldStatus",
            "type": {
              "defined": {
                "name": "slotStatus"
              }
            }
          },
          {
            "name": "newStatus",
            "type": {
              "defined": {
                "name": "slotStatus"
              }
            }
          },
          {
            "name": "changedBy",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "transactionRecorded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "transaction",
            "type": "pubkey"
          },
          {
            "name": "transactionType",
            "type": {
              "defined": {
                "name": "transactionType"
              }
            }
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "sender",
            "type": "pubkey"
          },
          {
            "name": "recipient",
            "type": "pubkey"
          },
          {
            "name": "campaign",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "slot",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "auction",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "dispute",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "transactionType",
      "docs": [
        "Transaction type for payment history"
      ],
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "deposit"
          },
          {
            "name": "withdrawal"
          },
          {
            "name": "payment"
          },
          {
            "name": "refund"
          },
          {
            "name": "fee"
          },
          {
            "name": "dispute"
          }
        ]
      }
    },
    {
      "name": "twitterAccount",
      "docs": [
        "Twitter account information with verification status"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "docs": [
              "The wallet that owns this Twitter account integration"
            ],
            "type": "pubkey"
          },
          {
            "name": "twitterId",
            "docs": [
              "Twitter account identifier (numeric ID)"
            ],
            "type": "string"
          },
          {
            "name": "twitterHandle",
            "docs": [
              "Twitter handle without @ symbol"
            ],
            "type": "string"
          },
          {
            "name": "requiredApprovals",
            "docs": [
              "Number of approvals required for content"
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
    },
    {
      "name": "twitterAccountRegistered",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "twitterId",
            "type": "string"
          },
          {
            "name": "twitterHandle",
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
      "name": "twitterAccountVerified",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "twitterAccount",
            "type": "pubkey"
          },
          {
            "name": "timestamp",
            "type": "i64"
          }
        ]
      }
    }
  ]
};
