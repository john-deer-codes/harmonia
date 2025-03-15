// start with the cors header when building a blink

import {
  ActionGetResponse,
  ACTIONS_CORS_HEADERS,
  BLOCKCHAIN_IDS,
} from "@solana/actions";

const blockchain = BLOCKCHAIN_IDS.devnet;

const headers = {
  ...ACTIONS_CORS_HEADERS,
  "x-blockchain-ids": blockchain,
  "x-action-version": "2.4",
};

export const OPTIONS = async () => {
  return new Response(null, { headers });
};

export const GET = async () => {
  //
  const payload: ActionGetResponse = {
    title: "My first blink",
    icon: "https://pbs.twimg.com/profile_images/1882402946341584896/Xl8gPr2c_400x400.jpg",
    description: "Don't really know what's going to happen here",
    label: "Tap blink lol",
    links: {
      actions: [
        //
        {
          type: "transaction",
          href: "/lol/w",
          label: "Tap the blink",
          parameters: [
            {
              type: "text",
              name: "memo text",
              label: "enter something here",
              required: true,
            },
          ],
        },
      ],
    },
  };

  return Response.json(payload, { headers });
};
