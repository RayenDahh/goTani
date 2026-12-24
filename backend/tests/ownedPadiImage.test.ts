import assert from "node:assert/strict";
import { test } from "node:test";

import { extractOwnedPadiImagePath } from "../src/lib/ownedPadiImage.ts";

const projectUrl = "https://project-ref.supabase.co";
const userId = "60b6bfae-91d0-4c50-8f04-6386f7436d60";

test("menerima signed image URL dari folder pengguna sendiri", () => {
    const imageUrl =
        `${projectUrl}/storage/v1/object/sign/padi/${userId}/daun.jpg?token=signed`;

    assert.equal(
        extractOwnedPadiImagePath(imageUrl, projectUrl, userId),
        `${userId}/daun.jpg`
    );
});

test("menolak signed image URL milik pengguna lain", () => {
    const imageUrl =
        `${projectUrl}/storage/v1/object/sign/padi/other-user/daun.jpg?token=signed`;

    assert.equal(
        extractOwnedPadiImagePath(imageUrl, projectUrl, userId),
        null
    );
});

test("menolak URL dari project atau bucket lain", () => {
    const otherProjectUrl =
        `https://attacker.supabase.co/storage/v1/object/sign/padi/${userId}/daun.jpg?token=signed`;
    const otherBucketUrl =
        `${projectUrl}/storage/v1/object/sign/private/${userId}/daun.jpg?token=signed`;

    assert.equal(
        extractOwnedPadiImagePath(otherProjectUrl, projectUrl, userId),
        null
    );
    assert.equal(
        extractOwnedPadiImagePath(otherBucketUrl, projectUrl, userId),
        null
    );
});

test("menolak URL tanpa token atau dengan path traversal", () => {
    const missingToken =
        `${projectUrl}/storage/v1/object/sign/padi/${userId}/daun.jpg`;
    const traversal =
        `${projectUrl}/storage/v1/object/sign/padi/${userId}/%2e%2e/other.jpg?token=signed`;

    assert.equal(
        extractOwnedPadiImagePath(missingToken, projectUrl, userId),
        null
    );
    assert.equal(
        extractOwnedPadiImagePath(traversal, projectUrl, userId),
        null
    );
});
