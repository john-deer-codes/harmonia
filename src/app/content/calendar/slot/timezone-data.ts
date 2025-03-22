// timezone-data.ts
export type TimeZone = {
  region: string;
  city: string;
  offset: string;
};

export const timeZones: TimeZone[] = [
  // GMT-12:00
  { region: "Etc", city: "GMT-12", offset: "GMT-12:00" },
  { region: "Pacific", city: "Baker Island", offset: "GMT-12:00" },

  // GMT-11:00
  { region: "Pacific", city: "Midway", offset: "GMT-11:00" },
  { region: "Pacific", city: "Niue", offset: "GMT-11:00" },
  { region: "Pacific", city: "Pago Pago", offset: "GMT-11:00" },
  { region: "Etc", city: "GMT-11", offset: "GMT-11:00" },

  // GMT-10:00
  { region: "Pacific", city: "Honolulu", offset: "GMT-10:00" },
  { region: "Pacific", city: "Tahiti", offset: "GMT-10:00" },
  { region: "Pacific", city: "Rarotonga", offset: "GMT-10:00" },
  { region: "America", city: "Adak", offset: "GMT-10:00" },
  { region: "Etc", city: "GMT-10", offset: "GMT-10:00" },

  // GMT-09:30
  { region: "Pacific", city: "Marquesas", offset: "GMT-09:30" },

  // GMT-09:00
  { region: "America", city: "Anchorage", offset: "GMT-09:00" },
  { region: "Pacific", city: "Gambier", offset: "GMT-09:00" },
  { region: "America", city: "Juneau", offset: "GMT-09:00" },
  { region: "America", city: "Nome", offset: "GMT-09:00" },
  { region: "America", city: "Yakutat", offset: "GMT-09:00" },
  { region: "Etc", city: "GMT-9", offset: "GMT-09:00" },

  // GMT-08:00
  { region: "America", city: "Los Angeles", offset: "GMT-08:00" },
  { region: "America", city: "Tijuana", offset: "GMT-08:00" },
  { region: "America", city: "Vancouver", offset: "GMT-08:00" },
  { region: "America", city: "Whitehorse", offset: "GMT-08:00" },
  { region: "Pacific", city: "Pitcairn", offset: "GMT-08:00" },
  { region: "Etc", city: "GMT-8", offset: "GMT-08:00" },

  // GMT-07:00
  { region: "America", city: "Denver", offset: "GMT-07:00" },
  { region: "America", city: "Phoenix", offset: "GMT-07:00" },
  { region: "America", city: "Edmonton", offset: "GMT-07:00" },
  { region: "America", city: "Mazatlan", offset: "GMT-07:00" },
  { region: "America", city: "Chihuahua", offset: "GMT-07:00" },
  { region: "Etc", city: "GMT-7", offset: "GMT-07:00" },

  // GMT-06:00
  { region: "America", city: "Chicago", offset: "GMT-06:00" },
  { region: "America", city: "Mexico City", offset: "GMT-06:00" },
  { region: "America", city: "Winnipeg", offset: "GMT-06:00" },
  { region: "America", city: "Costa Rica", offset: "GMT-06:00" },
  { region: "America", city: "El Salvador", offset: "GMT-06:00" },
  { region: "America", city: "Guatemala", offset: "GMT-06:00" },
  { region: "America", city: "Managua", offset: "GMT-06:00" },
  { region: "Etc", city: "GMT-6", offset: "GMT-06:00" },

  // GMT-05:00
  { region: "America", city: "New York", offset: "GMT-05:00" },
  { region: "America", city: "Toronto", offset: "GMT-05:00" },
  { region: "America", city: "Bogota", offset: "GMT-05:00" },
  { region: "America", city: "Lima", offset: "GMT-05:00" },
  { region: "America", city: "Kingston", offset: "GMT-05:00" },
  { region: "America", city: "Panama", offset: "GMT-05:00" },
  { region: "America", city: "Havana", offset: "GMT-05:00" },
  { region: "Etc", city: "GMT-5", offset: "GMT-05:00" },

  // GMT-04:00
  { region: "America", city: "Halifax", offset: "GMT-04:00" },
  { region: "America", city: "Puerto Rico", offset: "GMT-04:00" },
  { region: "America", city: "Santiago", offset: "GMT-04:00" },
  { region: "America", city: "Santo Domingo", offset: "GMT-04:00" },
  { region: "America", city: "Caracas", offset: "GMT-04:00" },
  { region: "America", city: "La Paz", offset: "GMT-04:00" },
  { region: "Etc", city: "GMT-4", offset: "GMT-04:00" },

  // GMT-03:30
  { region: "America", city: "St. Johns", offset: "GMT-03:30" },

  // GMT-03:00
  { region: "America", city: "Sao Paulo", offset: "GMT-03:00" },
  { region: "America", city: "Buenos Aires", offset: "GMT-03:00" },
  { region: "America", city: "Montevideo", offset: "GMT-03:00" },
  { region: "America", city: "Asuncion", offset: "GMT-03:00" },
  { region: "America", city: "Greenland", offset: "GMT-03:00" },
  { region: "Antarctica", city: "Rothera", offset: "GMT-03:00" },
  { region: "Etc", city: "GMT-3", offset: "GMT-03:00" },

  // GMT-02:00
  { region: "America", city: "Noronha", offset: "GMT-02:00" },
  { region: "Atlantic", city: "South Georgia", offset: "GMT-02:00" },
  { region: "Etc", city: "GMT-2", offset: "GMT-02:00" },

  // GMT-01:00
  { region: "Atlantic", city: "Azores", offset: "GMT-01:00" },
  { region: "Atlantic", city: "Cape Verde", offset: "GMT-01:00" },
  { region: "Etc", city: "GMT-1", offset: "GMT-01:00" },

  // GMT+00:00
  { region: "Europe", city: "London", offset: "GMT+00:00" },
  { region: "Europe", city: "Dublin", offset: "GMT+00:00" },
  { region: "Europe", city: "Lisbon", offset: "GMT+00:00" },
  { region: "Africa", city: "Casablanca", offset: "GMT+00:00" },
  { region: "Africa", city: "Monrovia", offset: "GMT+00:00" },
  { region: "Atlantic", city: "Reykjavik", offset: "GMT+00:00" },
  { region: "Etc", city: "GMT+0", offset: "GMT+00:00" },

  // GMT+01:00
  { region: "Europe", city: "Berlin", offset: "GMT+01:00" },
  { region: "Europe", city: "Paris", offset: "GMT+01:00" },
  { region: "Europe", city: "Rome", offset: "GMT+01:00" },
  { region: "Europe", city: "Madrid", offset: "GMT+01:00" },
  { region: "Europe", city: "Brussels", offset: "GMT+01:00" },
  { region: "Europe", city: "Vienna", offset: "GMT+01:00" },
  { region: "Africa", city: "Lagos", offset: "GMT+01:00" },
  { region: "Africa", city: "Algiers", offset: "GMT+01:00" },
  { region: "Africa", city: "Tunis", offset: "GMT+01:00" },
  { region: "Etc", city: "GMT+1", offset: "GMT+01:00" },

  // GMT+02:00
  { region: "Europe", city: "Athens", offset: "GMT+02:00" },
  { region: "Europe", city: "Istanbul", offset: "GMT+02:00" },
  { region: "Europe", city: "Helsinki", offset: "GMT+02:00" },
  { region: "Europe", city: "Kiev", offset: "GMT+02:00" },
  { region: "Europe", city: "Bucharest", offset: "GMT+02:00" },
  { region: "Africa", city: "Cairo", offset: "GMT+02:00" },
  { region: "Africa", city: "Johannesburg", offset: "GMT+02:00" },
  { region: "Africa", city: "Harare", offset: "GMT+02:00" },
  { region: "Asia", city: "Jerusalem", offset: "GMT+02:00" },
  { region: "Etc", city: "GMT+2", offset: "GMT+02:00" },

  // GMT+03:00
  { region: "Europe", city: "Moscow", offset: "GMT+03:00" },
  { region: "Asia", city: "Baghdad", offset: "GMT+03:00" },
  { region: "Asia", city: "Kuwait", offset: "GMT+03:00" },
  { region: "Asia", city: "Riyadh", offset: "GMT+03:00" },
  { region: "Africa", city: "Nairobi", offset: "GMT+03:00" },
  { region: "Asia", city: "Qatar", offset: "GMT+03:00" },
  { region: "Etc", city: "GMT+3", offset: "GMT+03:00" },

  // GMT+03:30
  { region: "Asia", city: "Tehran", offset: "GMT+03:30" },

  // GMT+04:00
  { region: "Asia", city: "Dubai", offset: "GMT+04:00" },
  { region: "Asia", city: "Baku", offset: "GMT+04:00" },
  { region: "Asia", city: "Tbilisi", offset: "GMT+04:00" },
  { region: "Asia", city: "Yerevan", offset: "GMT+04:00" },
  { region: "Indian", city: "Mauritius", offset: "GMT+04:00" },
  { region: "Etc", city: "GMT+4", offset: "GMT+04:00" },

  // GMT+04:30
  { region: "Asia", city: "Kabul", offset: "GMT+04:30" },

  // GMT+05:00
  { region: "Asia", city: "Karachi", offset: "GMT+05:00" },
  { region: "Asia", city: "Tashkent", offset: "GMT+05:00" },
  { region: "Asia", city: "Yekaterinburg", offset: "GMT+05:00" },
  { region: "Asia", city: "Maldives", offset: "GMT+05:00" },
  { region: "Etc", city: "GMT+5", offset: "GMT+05:00" },

  // GMT+05:30
  { region: "Asia", city: "Kolkata", offset: "GMT+05:30" },
  { region: "Asia", city: "Colombo", offset: "GMT+05:30" },

  // GMT+05:45
  { region: "Asia", city: "Kathmandu", offset: "GMT+05:45" },

  // GMT+06:00
  { region: "Asia", city: "Dhaka", offset: "GMT+06:00" },
  { region: "Asia", city: "Almaty", offset: "GMT+06:00" },
  { region: "Asia", city: "Omsk", offset: "GMT+06:00" },
  { region: "Indian", city: "Chagos", offset: "GMT+06:00" },
  { region: "Etc", city: "GMT+6", offset: "GMT+06:00" },

  // GMT+06:30
  { region: "Asia", city: "Yangon", offset: "GMT+06:30" },
  { region: "Indian", city: "Cocos", offset: "GMT+06:30" },

  // GMT+07:00
  { region: "Asia", city: "Bangkok", offset: "GMT+07:00" },
  { region: "Asia", city: "Jakarta", offset: "GMT+07:00" },
  { region: "Asia", city: "Ho Chi Minh", offset: "GMT+07:00" },
  { region: "Asia", city: "Krasnoyarsk", offset: "GMT+07:00" },
  { region: "Etc", city: "GMT+7", offset: "GMT+07:00" },

  // GMT+08:00
  { region: "Asia", city: "Shanghai", offset: "GMT+08:00" },
  { region: "Asia", city: "Hong Kong", offset: "GMT+08:00" },
  { region: "Asia", city: "Singapore", offset: "GMT+08:00" },
  { region: "Asia", city: "Taipei", offset: "GMT+08:00" },
  { region: "Asia", city: "Kuala Lumpur", offset: "GMT+08:00" },
  { region: "Asia", city: "Manila", offset: "GMT+08:00" },
  { region: "Asia", city: "Perth", offset: "GMT+08:00" },
  { region: "Asia", city: "Irkutsk", offset: "GMT+08:00" },
  { region: "Etc", city: "GMT+8", offset: "GMT+08:00" },

  // GMT+08:45
  { region: "Australia", city: "Eucla", offset: "GMT+08:45" },

  // GMT+09:00
  { region: "Asia", city: "Tokyo", offset: "GMT+09:00" },
  { region: "Asia", city: "Seoul", offset: "GMT+09:00" },
  { region: "Asia", city: "Yakutsk", offset: "GMT+09:00" },
  { region: "Pacific", city: "Palau", offset: "GMT+09:00" },
  { region: "Etc", city: "GMT+9", offset: "GMT+09:00" },

  // GMT+09:30
  { region: "Australia", city: "Darwin", offset: "GMT+09:30" },
  { region: "Australia", city: "Adelaide", offset: "GMT+09:30" },

  // GMT+10:00
  { region: "Australia", city: "Brisbane", offset: "GMT+10:00" },
  { region: "Australia", city: "Sydney", offset: "GMT+10:00" },
  { region: "Australia", city: "Melbourne", offset: "GMT+10:00" },
  { region: "Australia", city: "Hobart", offset: "GMT+10:00" },
  { region: "Pacific", city: "Guam", offset: "GMT+10:00" },
  { region: "Pacific", city: "Port Moresby", offset: "GMT+10:00" },
  { region: "Asia", city: "Vladivostok", offset: "GMT+10:00" },
  { region: "Etc", city: "GMT+10", offset: "GMT+10:00" },

  // GMT+10:30
  { region: "Australia", city: "Lord Howe", offset: "GMT+10:30" },

  // GMT+11:00
  { region: "Pacific", city: "Noumea", offset: "GMT+11:00" },
  { region: "Pacific", city: "Solomon", offset: "GMT+11:00" },
  { region: "Pacific", city: "Efate", offset: "GMT+11:00" },
  { region: "Pacific", city: "Kosrae", offset: "GMT+11:00" },
  { region: "Pacific", city: "Norfolk", offset: "GMT+11:00" },
  { region: "Asia", city: "Magadan", offset: "GMT+11:00" },
  { region: "Etc", city: "GMT+11", offset: "GMT+11:00" },

  // GMT+12:00
  { region: "Pacific", city: "Fiji", offset: "GMT+12:00" },
  { region: "Pacific", city: "Funafuti", offset: "GMT+12:00" },
  { region: "Pacific", city: "Kwajalein", offset: "GMT+12:00" },
  { region: "Pacific", city: "Majuro", offset: "GMT+12:00" },
  { region: "Pacific", city: "Nauru", offset: "GMT+12:00" },
  { region: "Pacific", city: "Tarawa", offset: "GMT+12:00" },
  { region: "Pacific", city: "Wake", offset: "GMT+12:00" },
  { region: "Pacific", city: "Wallis", offset: "GMT+12:00" },
  { region: "Asia", city: "Kamchatka", offset: "GMT+12:00" },
  { region: "Etc", city: "GMT+12", offset: "GMT+12:00" },

  // GMT+13:00
  { region: "Pacific", city: "Apia", offset: "GMT+13:00" },
  { region: "Pacific", city: "Auckland", offset: "GMT+13:00" },
  { region: "Pacific", city: "Fakaofo", offset: "GMT+13:00" },
  { region: "Pacific", city: "Tongatapu", offset: "GMT+13:00" },
  { region: "Pacific", city: "Enderbury", offset: "GMT+13:00" },
  { region: "Antarctica", city: "McMurdo", offset: "GMT+13:00" },
  { region: "Etc", city: "GMT+13", offset: "GMT+13:00" },

  // GMT+13:45
  { region: "Pacific", city: "Chatham", offset: "GMT+13:45" },

  // GMT+14:00
  { region: "Pacific", city: "Kiritimati", offset: "GMT+14:00" },
  { region: "Etc", city: "GMT+14", offset: "GMT+14:00" },
];
