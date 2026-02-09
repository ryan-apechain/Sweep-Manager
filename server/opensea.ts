import { log } from "./index";

const OPENSEA_API_BASE = "https://api.opensea.io/api/v2";
const APECHAIN = "ape_chain";

interface OpenSeaListing {
  order_hash: string;
  protocol_address: string;
  price: {
    current: {
      value: string;
      decimals: number;
      currency: string;
    };
  };
  protocol_data: {
    parameters: {
      offer: Array<{
        token: string;
        identifierOrCriteria: string;
        itemType: number;
      }>;
    };
  };
  maker: {
    address: string;
  };
}

interface OpenSeaListingResponse {
  listings: OpenSeaListing[];
  next?: string;
}

export interface ParsedListing {
  orderHash: string;
  protocolAddress: string;
  tokenId: string;
  collectionAddress: string;
  priceWei: string;
  priceEth: number;
  currency: string;
  seller: string;
}

function getApiKey(): string {
  const key = process.env.OPENSEA_API_KEY;
  if (!key) throw new Error("OPENSEA_API_KEY not set");
  return key;
}

function headers(): Record<string, string> {
  return {
    "X-API-KEY": getApiKey(),
    "Accept": "application/json",
  };
}

export async function getCollectionSlug(contractAddress: string): Promise<string | null> {
  try {
    const res = await fetch(`${OPENSEA_API_BASE}/chain/${APECHAIN}/contract/${contractAddress}`, { headers: headers() });
    if (!res.ok) {
      log(`OpenSea contract lookup failed: ${res.status} ${res.statusText}`, "opensea");
      return null;
    }
    const data = await res.json();
    return data.collection || null;
  } catch (err: any) {
    log(`OpenSea contract lookup error: ${err.message}`, "opensea");
    return null;
  }
}

export async function getListingsForCollection(
  collectionSlug: string,
  limit = 20
): Promise<ParsedListing[]> {
  try {
    const url = `${OPENSEA_API_BASE}/listings/collection/${collectionSlug}/all?limit=${limit}`;
    const res = await fetch(url, { headers: headers() });

    if (!res.ok) {
      const text = await res.text();
      log(`OpenSea listings fetch failed: ${res.status} - ${text}`, "opensea");
      return [];
    }

    const data: OpenSeaListingResponse = await res.json();

    if (!data.listings || data.listings.length === 0) {
      return [];
    }

    return data.listings.map((listing) => {
      const offer = listing.protocol_data?.parameters?.offer?.[0];
      const tokenId = offer?.identifierOrCriteria || "unknown";
      const collectionAddress = offer?.token || "";

      const priceWei = listing.price.current.value;
      const decimals = listing.price.current.decimals || 18;
      const priceEth = parseFloat(priceWei) / Math.pow(10, decimals);

      return {
        orderHash: listing.order_hash,
        protocolAddress: listing.protocol_address,
        tokenId,
        collectionAddress: collectionAddress.toLowerCase(),
        priceWei,
        priceEth,
        currency: listing.price.current.currency || "APE",
        seller: listing.maker?.address || "",
      };
    });
  } catch (err: any) {
    log(`OpenSea listings error: ${err.message}`, "opensea");
    return [];
  }
}

export async function getListingsByContract(
  contractAddress: string,
  limit = 20
): Promise<ParsedListing[]> {
  const slug = await getCollectionSlug(contractAddress);
  if (!slug) {
    log(`Could not resolve collection slug for ${contractAddress}`, "opensea");
    return [];
  }
  log(`Resolved collection slug: ${slug} for ${contractAddress}`, "opensea");
  return getListingsForCollection(slug, limit);
}

export async function getFulfillmentData(
  orderHash: string,
  protocolAddress: string,
  fulfillerAddress: string
): Promise<any | null> {
  try {
    const requestBody = {
      listing: {
        hash: orderHash,
        chain: APECHAIN,
        protocol_address: protocolAddress,
      },
      fulfiller: {
        address: fulfillerAddress,
      },
    };
    log(`Fulfillment request: ${JSON.stringify(requestBody)}`, "opensea");

    const res = await fetch(`${OPENSEA_API_BASE}/listings/fulfillment_data`, {
      method: "POST",
      headers: {
        ...headers(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    if (!res.ok) {
      const text = await res.text();
      log(`OpenSea fulfillment failed for order ${orderHash}: ${res.status} - ${text}`, "opensea");
      return null;
    }

    const data = await res.json();
    const txn = data?.fulfillment_data?.transaction;
    if (txn) {
      log(`Fulfillment OK for ${orderHash}: to=${txn.to}, hasData=${!!txn.data}, hasInputData=${!!txn.input_data}, fn=${(txn.function as string)?.slice(0, 80) || 'none'}, value=${txn.value}`, "opensea");
      if (txn.data) {
        log(`Fulfillment has pre-encoded data (length ${txn.data.length}): ${txn.data.slice(0, 74)}...`, "opensea");
      }
      if (txn.input_data) {
        log(`Fulfillment input_data keys: ${JSON.stringify(Object.keys(txn.input_data))}`, "opensea");
      }
    } else {
      log(`Fulfillment response missing transaction for ${orderHash}: ${JSON.stringify(data).slice(0, 500)}`, "opensea");
    }
    return data;
  } catch (err: any) {
    log(`OpenSea fulfillment error: ${err.message}`, "opensea");
    return null;
  }
}
