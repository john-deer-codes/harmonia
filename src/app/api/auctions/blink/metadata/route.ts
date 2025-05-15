type DataRow = {
  key: string;
  title: string;
  value: string;
  icon?: string;
  url?: string;
};
type BlinkData = {
  rows: DataRow[];
  extendedDescription: string;
};

export const GET = async () => {
  //

  //   need to check if they is registered on our platform

  const payload = {
    rows: [
      { key: "apy", title: "apy", value: "7%" },
      { key: "tvl", title: "TVL", value: "$2.28M" },
    ],
    extendedDescription: "*Markdown markup*",
  };

  return Response.json(payload);
};
