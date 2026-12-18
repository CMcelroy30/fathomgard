// Local coordinates from the eight-circuit reference sheet. Each segment is
// drawn in sailing order. Overlapping laps use the same segment by reference.
window.ROYAL_ROUTES = {
  width: 1150,
  height: 691,
  edges: {
    northPass: "M 660 212 C 611 206 553 215 511 212",
    crownNorth: "M 511 212 C 421 206 457 151 342 103 C 305 88 266 80 237 80",
    outerKelp: "M 237 80 C 187 80 153 88 105 121 C 34 169 54 232 52 305",
    northFork: "M 511 212 C 469 209 441 207 404 225",
    verdantStrait: "M 404 225 C 376 239 362 246 337 248 C 262 254 184 240 120 244 C 83 246 53 260 52 305",
    kelpWest: "M 52 305 C 51 342 48 363 50 381",
    coralNorth: "M 50 381 C 56 439 84 440 142 442 C 190 444 210 449 211 513",
    coralEast: "M 211 513 C 212 575 226 600 302 600",
    coralWest: "M 50 381 C 57 444 39 502 91 546 C 128 577 227 600 302 600",
    westernReturn: "M 302 600 C 348 600 359 580 387 544 C 412 512 401 492 418 458",
    fangs: "M 302 600 C 339 600 341 644 410 660 C 467 673 520 658 524 607",
    fangsReturn: "M 524 607 C 527 561 502 548 461 532 C 419 515 405 484 418 458",
    westernMerge: "M 418 458 C 433 428 458 418 491 418",
    glasswater: "M 524 607 C 526 581 540 568 580 568 C 612 568 667 575 700 581",
    glasswaterEast: "M 700 581 C 727 586 740 592 760 602",
    centralWest: "M 404 225 C 347 253 329 295 394 369 C 429 409 444 418 491 418",
    southWest: "M 491 418 C 514 418 533 422 555 426",
    innerWest: "M 511 212 C 469 209 449 260 449 315 C 449 369 495 415 555 426",
    southPass: "M 555 426 C 589 432 608 434 643 435",
    southEastFork: "M 643 435 C 655 435.4 663 436 675 436",
    maelstromEast: "M 675 436 C 726 436 765 369 766 314 C 767 253 727 220 660 212",
    eastChannel: "M 675 436 C 747 436 812 429 862 394",
    southDrop: "M 643 435 C 689 436.4 708 490 718 536 C 725 569 735 589.5 760 602",
    southForest: "M 760 602 C 789 616.5 825 630 864 630",
    southFringe: "M 864 630 C 947 630 1036 614 1071 585 C 1094 566 1100 478 1100 434",
    eastRise: "M 864 630 C 948 630 935 550 981 519 C 1028 487 1100 503 1100 434",
    easternReturn: "M 1100 434 C 1100 395 1076 383 1032 361",
    eastFringe: "M 1100 434 C 1100 397 1096 379 1096 337",
    redSeaEast: "M 1096 337 C 1096 258 1081 171 1025 119 C 975 73 899 43 851 43",
    redSeaWest: "M 851 43 C 758 43 739 89 724 155 C 714 199 697 216.4 660 212",
    forestGap: "M 864 630 C 898 630 932 601 930 548 C 928 494 830 416.4 862 394",
    eastThroat: "M 862 394 C 877 383.5 892 367 910 354",
    spireWest: "M 910 354 C 948 327 928 307 884 285",
    spireEast: "M 910 354 C 944 329 1005 339 1010 301",
    needle: "M 1010 301 C 1016 255 989 219 948 224 C 907 229 887 282.5 842 266",
    spireNorth: "M 884 285 C 871 278.5 853 270 842 266",
    northReach: "M 842 266 C 809 254 785 239 751 230 C 716 221 691 215.7 660 212",
    leviathanRise: "M 1032 361 C 1008 349 933 309.5 884 285",
    outerNeedle: "M 1032 361 C 1006 348 1005 339 1010 301",
  },
  ships: [
    {
      id: "selachor", name: "Selachor", color: "#64d9c6", offset: 0.12,
      laps: [
        { name: "Habitat circuit", edges: [
          "northPass", "crownNorth", "outerKelp", "kelpWest", "coralNorth", "coralEast",
          "fangs", "glasswater", "glasswaterEast", "southForest", "forestGap", "eastThroat",
          "spireWest", "spireNorth", "northReach",
        ] },
      ],
    },
    {
      id: "ashvane", name: "Ashvane", color: "#ef8447", offset: 0.83,
      laps: [
        { name: "Inner lap", edges: [
          "northPass", "innerWest", "southPass", "southEastFork", "eastChannel",
          "eastThroat", "spireEast", "needle", "northReach",
        ] },
        { name: "Outer lap", edges: [
          "northPass", "innerWest", "southPass", "southDrop", "southForest",
          "eastRise", "eastFringe", "redSeaEast", "redSeaWest",
        ] },
      ],
    },
    {
      id: "the-gutter", name: "The Gutter", color: "#77eb42", offset: 0.22,
      laps: [
        { name: "Outer lap", edges: [
          "northPass", "crownNorth", "outerKelp", "kelpWest", "coralWest", "westernReturn",
          "westernMerge", "southWest", "southPass", "southDrop", "southForest", "southFringe",
          "eastFringe", "redSeaEast", "redSeaWest",
        ] },
        { name: "Inner lap", edges: [
          "northPass", "innerWest", "southPass", "southEastFork", "maelstromEast",
        ] },
      ],
    },
    {
      id: "leviathan", name: "Leviathan", color: "#f5f6f7", offset: 0.37,
      laps: [
        { name: "Eastern circuit", edges: [
          "northPass", "northFork", "centralWest", "southWest", "southPass", "southDrop",
          "southForest", "eastRise", "easternReturn", "leviathanRise", "spireNorth", "northReach",
        ] },
      ],
    },
    {
      id: "tidehaven", name: "Tidehaven", color: "#243bb8", offset: 0.092,
      laps: [
        { name: "Inner lap", edges: [
          "northPass", "northFork", "verdantStrait", "kelpWest", "coralNorth", "coralEast",
          "westernReturn", "westernMerge", "southWest", "southPass", "southEastFork",
          "eastChannel", "eastThroat", "spireWest", "spireNorth", "northReach",
        ] },
        { name: "Outer lap", edges: [
          "northPass", "crownNorth", "outerKelp", "kelpWest", "coralNorth", "coralEast",
          "westernReturn", "westernMerge", "southWest", "southPass", "southEastFork",
          "eastChannel", "eastThroat", "spireWest", "spireNorth", "northReach",
        ] },
      ],
    },
    {
      id: "mistwhale", name: "Mistwhale", color: "#f0efab", offset: 0.42,
      laps: [
        { name: "Solitude circuit", edges: [
          "northPass", "northFork", "verdantStrait", "kelpWest", "coralWest", "fangs",
          "fangsReturn", "westernMerge", "southWest", "southPass", "southDrop", "southForest",
          "forestGap", "eastThroat", "spireEast", "needle", "northReach",
        ] },
      ],
    },
    {
      id: "cravix", name: "Cravex", color: "#494a50", offset: 0.258,
      laps: [
        { name: "Inner lap", edges: [
          "northPass", "innerWest", "southPass", "southEastFork", "maelstromEast",
        ] },
        { name: "Outer lap", edges: [
          "northPass", "northFork", "verdantStrait", "kelpWest", "coralNorth", "coralEast",
          "westernReturn", "westernMerge", "southWest", "southPass", "southEastFork", "maelstromEast",
        ] },
      ],
    },
    {
      id: "aetheron", name: "Aetheron", color: "#a35acb", offset: 0.256,
      laps: [
        { name: "Inner lap", edges: [
          "northPass", "northFork", "centralWest", "southWest", "southPass", "southEastFork",
          "eastChannel", "eastThroat", "spireEast", "needle", "northReach",
        ] },
        { name: "Outer lap", edges: [
          "northPass", "crownNorth", "outerKelp", "kelpWest", "coralWest", "fangs",
          "fangsReturn", "westernMerge", "southWest", "southPass", "southDrop", "southForest",
          "eastRise", "easternReturn", "outerNeedle", "needle", "northReach",
        ] },
      ],
    },
  ],
}
