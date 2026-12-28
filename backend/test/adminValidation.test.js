import assert from "node:assert/strict";
import { readFile, unlink } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import app from "../app.js";
import requireAdmin from "../middleware/adminMiddleware.js";
import {
  validateAdminPageInput,
  validateCategoryInput,
  validateProductInput,
} from "../utils/adminValidation.js";
import {
  validateBraceletDesignInput,
  validateCharmInput,
} from "../utils/braceletValidation.js";
import { createBraceletOrderSnapshot } from "../utils/braceletOrderSnapshot.js";
import { builtInBraceletStyle } from "../utils/braceletBase.js";
import { isSupportedImage, storeProductImage } from "../utils/imageStorage.js";
import { validateCheckoutInput } from "../utils/checkoutValidation.js";
import {
  createRazorpaySignature,
  isValidRazorpaySignature,
} from "../utils/razorpay.js";
import { validateCartInput } from "../utils/cartValidation.js";

const validProduct = {
  name: "Crochet flower",
  description: "A handmade flower.",
  images: ["https://images.example.test/flower.webp"],
  price: 250,
  discountPrice: 200,
  category: "650000000000000000000001",
  availableColors: ["Pink", "Cream"],
  size: "Small",
  stock: 5,
  availability: "available",
};

test("charm validation accepts catalog details without an unused unit price", () => {
  const starterCharm = validateCharmInput({
    name: "Daisy",
    image: "/api/bracelets/images/650000000000000000000001",
  });
  assert.equal(starterCharm.error, undefined);
  assert.equal(
    starterCharm.data.image,
    "/api/bracelets/images/650000000000000000000001",
  );

  const charm = validateCharmInput({
    name: "Daisy",
    image: "/api/bracelets/images/650000000000000000000002",
    isActive: false,
  });
  assert.equal(charm.error, undefined);
  assert.equal(charm.data.name, "Daisy");
  assert.equal(charm.data.isActive, false);
  assert.match(
    validateCharmInput({
      name: "Unsafe",
      image: "javascript:alert(1)",
    }).error,
    /uploaded to bracelet image storage/,
  );
  assert.match(
    validateCharmInput({
      name: "Not stored",
      image: "https://images.example.test/daisy.webp",
    }).error,
    /uploaded to bracelet image storage/,
  );
});

test("bracelet design validation normalizes IDs and enforces checkout requirements", () => {
  const styleId = "650000000000000000000001";
  const charmId = "650000000000000000000002";
  const design = validateBraceletDesignInput({
    styleId: styleId.toUpperCase(),
    charmIds: [charmId.toUpperCase(), charmId],
    charmPositions: [{ x: 25, y: 30 }, { x: 75, y: 70 }],
    wristSize: " 16 cm ",
    notes: "  Please use a pink thread. ",
  });
  assert.equal(design.error, undefined);
  assert.equal(design.data.styleId, styleId);
  assert.deepEqual(design.data.charmIds, [charmId, charmId]);
  assert.deepEqual(design.data.charmPositions, [
    { x: 25, y: 30 },
    { x: 75, y: 70 },
  ]);
  assert.equal(design.data.wristSize, "16 cm");
  assert.equal(design.data.notes, "Please use a pink thread.");

  assert.match(
    validateBraceletDesignInput({
      styleId,
      charmIds: Array(9).fill(charmId),
    }).error,
    /between 1 and 8/,
  );
  assert.match(
    validateBraceletDesignInput({ styleId, charmIds: [] }).error,
    /between 1 and 8/,
  );
  assert.match(
    validateBraceletDesignInput({
      styleId,
      charmIds: [charmId],
      charmPositions: [{ x: 101, y: 50 }],
    }).error,
    /positions must be valid percentages/,
  );
});

test("bracelet order snapshots preserve placement and use the fixed charm pricing rule", () => {
  const style = {
    _id: "style-id",
    name: "Reguler",
    image: "/uploads/products/reguler.jpg",
    basePrice: 900,
  };
  const charms = [
    {
      _id: "charm-a",
      name: "Daisy",
      image: "/uploads/products/daisy.jpg",
    },
    {
      _id: "charm-b",
      name: "Heart",
      image: "/uploads/products/heart.jpg",
    },
    {
      _id: "charm-c",
      name: "Star",
      image: "/uploads/products/star.jpg",
    },
    {
      _id: "charm-d",
      name: "Moon",
      image: "/uploads/products/moon.jpg",
    },
  ];

  const order = createBraceletOrderSnapshot(
    style,
    charms,
    ["charm-b", "charm-a", "charm-c", "charm-d"],
    [{ x: 15, y: 25 }, { x: 50, y: 65 }, { x: 85, y: 30 }, { x: 60, y: 90 }],
  );
  assert.deepEqual(
    order.charms.map((charm) => [
      charm.name,
      charm.position,
      charm.price,
      charm.x,
      charm.y,
    ]),
    [
      ["Heart", 0, 0, 15, 25],
      ["Daisy", 1, 0, 50, 65],
      ["Star", 2, 0, 85, 30],
      ["Moon", 3, 20, 60, 90],
    ],
  );
  assert.equal(order.braceletStyle.basePrice, 100);
  assert.equal(order.totalPrice, 120);
  const builtInOrder = createBraceletOrderSnapshot(
    builtInBraceletStyle,
    charms,
    ["charm-a"],
  );
  assert.equal(builtInOrder.braceletStyle.id, builtInBraceletStyle._id);
  assert.equal(
    builtInOrder.braceletStyle.image,
    "/api/bracelets/images/assets/reguler-bracelet-base.svg",
  );
  assert.equal(builtInOrder.totalPrice, 100);
  assert.throws(
    () => createBraceletOrderSnapshot(style, charms, ["missing"]),
    /unavailable bracelet charm/,
  );
});

test("admin product validation accepts product details and rejects unsafe images", () => {
  const result = validateProductInput(validProduct);
  assert.equal(result.error, undefined);
  assert.equal(result.data.discountPrice, 200);

  const legacyRequestMode = validateProductInput({
    ...validProduct,
    orderMode: "request",
  });
  assert.equal(legacyRequestMode.error, undefined);
  assert.equal(legacyRequestMode.data.orderMode, undefined);

  assert.match(
    validateProductInput({
      ...validProduct,
      images: ["javascript:alert(1)"],
    }).error,
    /image URLs/,
  );
  assert.equal(
    validateProductInput({
      ...validProduct,
      images: [
        "/uploads/products/550e8400-e29b-41d4-a716-446655440000.jpg",
      ],
    }).error,
    undefined,
  );
  assert.match(
    validateProductInput({
      ...validProduct,
      images: ["/uploads/products/../../secrets.jpg"],
    }).error,
    /image URLs/,
  );
  assert.match(
    validateProductInput({ ...validProduct, discountPrice: 250 }).error,
    /lower than the regular price/,
  );
  assert.match(
    validateProductInput({ ...validProduct, stock: 1.5 }).error,
    /whole number/,
  );
});

test("admin category validation creates a URL-friendly slug", () => {
  const result = validateCategoryInput({ name: "Crochet Flowers" });
  assert.equal(result.error, undefined);
  assert.equal(result.data.slug, "crochet-flowers");
  assert.equal(result.data.isActive, true);
});

test("checkout validation accepts a normalized delivery address and rejects invalid quantities", () => {
  const validCheckout = validateCheckoutInput({
    items: [
      {
        productId: "650000000000000000000001",
        quantity: 2,
        selectedColor: " Pink ",
      },
    ],
    shippingAddress: {
      fullName: " Mira Patel ",
      phone: " 9876543210 ",
      street: " 12 Flower Road ",
      city: " Ahmedabad ",
      state: " Gujarat ",
      postalCode: " 380001 ",
      country: " India ",
    },
  });
  assert.equal(validCheckout.error, undefined);
  assert.equal(validCheckout.data.items[0].selectedColor, "Pink");
  assert.equal(validCheckout.data.shippingAddress.country, "India");
  assert.equal(validCheckout.data.shippingAddress.fullName, "Mira Patel");
  assert.match(
    validateCheckoutInput({
      items: [{ productId: "650000000000000000000001", quantity: 0 }],
      shippingAddress: validCheckout.data.shippingAddress,
    }).error,
    /invalid product or quantity/,
  );
});

test("checkout validation accepts a bracelet design alongside product items", () => {
  const result = validateCheckoutInput({
    items: [
      {
        kind: "product",
        productId: "650000000000000000000003",
        quantity: 2,
      },
      {
        kind: "bracelet",
        quantity: 1,
        bracelet: {
          styleId: "000000000000000000000001",
          charmIds: ["650000000000000000000002"],
          charmPositions: [{ x: 40, y: 55 }],
          wristSize: "16 cm",
          notes: "Use a silver clasp.",
        },
      },
    ],
    shippingAddress: {
      fullName: "Mira Patel",
      phone: "9876543210",
      street: "12 Flower Road",
      city: "Ahmedabad",
      state: "Gujarat",
      postalCode: "380001",
      country: "India",
    },
  });

  assert.equal(result.error, undefined);
  assert.deepEqual(result.data.items.map((item) => item.kind), [
    "product",
    "bracelet",
  ]);
  assert.equal(result.data.items[1].bracelet.wristSize, "16 cm");
  assert.deepEqual(result.data.items[1].bracelet.charmPositions, [
    { x: 40, y: 55 },
  ]);
  const defaultPositionDesign = validateBraceletDesignInput({
    styleId: "000000000000000000000001",
    charmIds: ["650000000000000000000002"],
    charmPositions: [],
  });
  assert.deepEqual(defaultPositionDesign.data.charmPositions, []);
});

test("cart validation accepts product options and rejects duplicate or unsafe items", () => {
  const result = validateCartInput({
    items: [
      {
        productId: "650000000000000000000001",
        quantity: 2,
        selectedColor: " Pink ",
      },
    ],
  });
  assert.equal(result.error, undefined);
  assert.deepEqual(result.data.items[0], {
    product: "650000000000000000000001",
    quantity: 2,
    selectedColor: "Pink",
    selectedSize: "",
  });
  assert.match(
    validateCartInput({
      items: [
        { productId: "650000000000000000000001", quantity: 1 },
        { productId: "650000000000000000000001", quantity: 1 },
      ],
    }).error,
    /Combine matching products/,
  );
  assert.match(
    validateCartInput({
      items: [{ productId: "not-an-id", quantity: 1 }],
    }).error,
    /invalid/,
  );
});

test("cart validation preserves custom bracelet design data and combines duplicates", () => {
  const bracelet = {
    kind: "bracelet",
    quantity: 1,
    bracelet: {
      styleId: "000000000000000000000001",
      charmIds: ["650000000000000000000002"],
      charmPositions: [{ x: 40, y: 55 }],
      wristSize: "16 cm",
      notes: "",
    },
  };
  const result = validateCartInput({ items: [bracelet] });

  assert.equal(result.error, undefined);
  assert.equal(result.data.items[0].kind, "bracelet");
  assert.deepEqual(result.data.items[0].bracelet.charms, [
    {
      charm: "650000000000000000000002",
      x: 40,
      y: 55,
    },
  ]);
  assert.match(
    validateCartInput({ items: [bracelet, bracelet] }).error,
    /Combine matching bracelets/,
  );
});

test("Razorpay signatures are verified using constant-time comparison", () => {
  const signature = createRazorpaySignature("order_123", "pay_123", "secret");
  assert.equal(
    isValidRazorpaySignature("order_123", "pay_123", signature, "secret"),
    true,
  );
  assert.equal(
    isValidRazorpaySignature("order_123", "pay_456", signature, "secret"),
    false,
  );
  assert.equal(
    isValidRazorpaySignature("order_123", "pay_123", "not-a-signature", "secret"),
    false,
  );
});

test("admin product paging is capped and validates search", () => {
  assert.deepEqual(validateAdminPageInput({ page: "2", limit: "50" }).data, {
    page: 2,
    limit: 50,
    search: "",
  });
  assert.match(validateAdminPageInput({ limit: "101" }).error, /limit/);
});

test("admin-only middleware rejects customers and allows administrators", () => {
  let statusCode = 200;
  let responseBody;
  let nextCalled = false;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };

  requireAdmin({ user: { role: "customer" } }, response, () => {
    nextCalled = true;
  });
  assert.equal(statusCode, 403);
  assert.match(responseBody.message, /administrator/i);
  assert.equal(nextCalled, false);

  requireAdmin({ user: { role: "admin" } }, response, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test("image upload validation checks file signatures, not only file names", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(isSupportedImage({ mimetype: "image/png", buffer: png }), true);
  assert.equal(
    isSupportedImage({ mimetype: "image/png", buffer: Buffer.from("not an image") }),
    false,
  );
});

test("product images are saved under generated local URLs", async () => {
  const buffer = Buffer.from([0xff, 0xd8, 0xff, 0x01]);
  const url = await storeProductImage({ mimetype: "image/jpeg", buffer });
  const uploadsDirectory = fileURLToPath(
    new URL("../uploads/products/", import.meta.url),
  );
  const storedPath = path.join(uploadsDirectory, path.basename(url));
  const server = app.listen(0);

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    assert.match(
      url,
      /^\/uploads\/products\/[a-f\d-]+\.jpg$/i,
    );
    assert.deepEqual(await readFile(storedPath), buffer);

    const response = await fetch(
      `http://127.0.0.1:${server.address().port}${url}`,
    );
    assert.equal(response.status, 200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), buffer);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await unlink(storedPath);
  }
});
