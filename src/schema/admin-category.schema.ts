const categoryFields = {
    name: { type: "string", minLength: 1, maxLength: 120 },
    parentId: { anyOf: [{ type: "string", format: "uuid" }, { type: "null" }] },
    isActive: { type: "boolean" },
};

export const categoryCreateSchema = {
    body: {
        type: "object",
        required: ["name"],
        properties: categoryFields,
        additionalProperties: false,
    },
} as const;

export const categoryUpdateSchema = {
    params: {
        type: "object",
        required: ["id"],
        properties: { id: { type: "string", format: "uuid" } },
    },
    body: {
        type: "object",
        minProperties: 1,
        properties: categoryFields,
        additionalProperties: false,
    },
} as const;

export const categoryIdSchema = {
    params: {
        type: "object",
        required: ["id"],
        properties: { id: { type: "string", format: "uuid" } },
    },
} as const;

export const adminStoreListSchema = {
    querystring: {
        type: "object",
        additionalProperties: false,
        properties: {
            page: { type: "integer", minimum: 1 },
            limit: { type: "integer", minimum: 1, maximum: 100 },
            search: { type: "string", maxLength: 200 },
        },
    },
} as const;

export const adminStoreIdSchema = {
    params: {
        type: "object",
        required: ["id"],
        properties: { id: { type: "string", format: "uuid" } },
    },
} as const;
