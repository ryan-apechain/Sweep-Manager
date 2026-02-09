import { log } from "./index";
import { ethers } from "ethers";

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

function structToArray(value: any): any {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(structToArray);
  return Object.values(value).map(structToArray);
}

function tryEncodeCalldata(fnSignature: string, inputData: Record<string, any>): string | null {
  try {
    const iface = new ethers.Interface([`function ${fnSignature}`]);
    const fnName = fnSignature.split("(")[0];
    const fragment = iface.getFunction(fnName);
    if (!fragment) {
      log(`[encode] Function fragment not found for: ${fnName}`, "opensea");
      return null;
    }

    const orderedArgs = fragment.inputs.map((input) => {
      const value = inputData[input.name];
      if (value === undefined) {
        log(`[encode] Missing param ${input.name} in input_data`, "opensea");
        return null;
      }
      if (input.type.includes("tuple") || input.type.includes("(")) {
        return structToArray(value);
      }
      return value;
    });

    if (orderedArgs.some((a) => a === null)) {
      log(`[encode] Some params were missing, attempting positional fallback`, "opensea");
      const positionalArgs = Object.values(inputData).map(structToArray);
      try {
        return iface.encodeFunctionData(fnName, positionalArgs);
      } catch {
        return null;
      }
    }

    return iface.encodeFunctionData(fnName, orderedArgs);
  } catch (err: any) {
    log(`[encode] Encoding failed: ${err.message?.slice(0, 200)}`, "opensea");
    return null;
  }
}

const SEAPORT_FULFILL_AVAILABLE_ABI = [
  "function fulfillAvailableAdvancedOrders(tuple(tuple(address offerer, address zone, tuple(uint8 itemType, address token, uint256 identifierOrCriteria, uint256 startAmount, uint256 endAmount)[] offer, tuple(uint8 itemType, address token, uint256 identifierOrCriteria, uint256 startAmount, uint256 endAmount, address recipient)[] consideration, uint8 orderType, uint256 startTime, uint256 endTime, bytes32 zoneHash, uint256 salt, bytes32 conduitKey, uint256 totalOriginalConsiderationItems) parameters, uint120 numerator, uint120 denominator, bytes signature, bytes extraData)[] advancedOrders, tuple(uint256 orderIndex, uint8 side, uint256 index, uint256 identifier, bytes32[] criteriaProof)[] criteriaResolvers, tuple(uint256 orderIndex, uint256 itemIndex)[][] offerFulfillments, tuple(uint256 orderIndex, uint256 itemIndex)[][] considerationFulfillments, bytes32 fulfillerConduitKey, address recipient, uint256 maximumFulfilled) external payable returns (bool[], tuple(tuple(uint8 itemType, address token, uint256 identifier, uint256 amount) item, address offerer, address conduitKey)[])",
];

export interface BatchFulfillmentResult {
  to: string;
  data: string;
  value: string;
  purchaseIds: string[];
}

export function constructBatchSeaportTransaction(
  fulfillmentResponses: Array<{
    purchaseId: string;
    fulfillment: any;
    value: string;
  }>,
  recipientAddress: string
): BatchFulfillmentResult | null {
  try {
    const allOrders: any[] = [];
    const orderMap: Array<{ purchaseId: string; orderCount: number }> = [];
    let seaportAddress: string | null = null;
    let totalValue = BigInt(0);

    for (const resp of fulfillmentResponses) {
      const fulfillmentData = resp.fulfillment?.fulfillment_data;
      const topKeys = Object.keys(resp.fulfillment || {});
      const fdKeys = Object.keys(fulfillmentData || {});
      log(`[batch-seaport] Purchase ${resp.purchaseId}: top-level keys=${JSON.stringify(topKeys)}, fulfillment_data keys=${JSON.stringify(fdKeys)}`, "opensea");

      const orders = fulfillmentData?.orders;
      const txn = fulfillmentData?.transaction;

      if (!orders || orders.length === 0) {
        const inputData = txn?.input_data;
        log(`[batch-seaport] No orders array for purchase ${resp.purchaseId}, checking input_data. Keys: ${JSON.stringify(Object.keys(inputData || {}))}, fn=${txn?.function?.slice(0, 60) || 'none'}`, "opensea");
        
        let extractedOrder: any = null;
        
        if (inputData?.order?.parameters?.offer && inputData?.order?.parameters?.consideration) {
          extractedOrder = inputData.order;
          log(`[batch-seaport] Found full order struct in input_data.order`, "opensea");
        } else if (inputData?.parameters?.offer && inputData?.parameters?.consideration && inputData?.parameters?.offerer) {
          extractedOrder = { parameters: inputData.parameters, signature: inputData.signature || "0x", extraData: inputData.extraData || "0x" };
          log(`[batch-seaport] Found full order params in input_data.parameters`, "opensea");
        }
        
        if (extractedOrder) {
          const params = extractedOrder.parameters;
          if (!params.offer || !params.consideration || !params.offerer || params.orderType === undefined) {
            log(`[batch-seaport] Extracted order missing required fields for purchase ${resp.purchaseId}, falling back`, "opensea");
            return null;
          }

          const signature = extractedOrder.signature || inputData?.signature || "0x";
          const syntheticOrder = { 
            parameters: params, 
            signature, 
            extraData: extractedOrder.extraData || "0x" 
          };
          
          const txTo = txn?.to;
          if (!txTo) {
            log(`[batch-seaport] No target address for purchase ${resp.purchaseId}`, "opensea");
            return null;
          }

          if (seaportAddress === null) {
            seaportAddress = txTo;
          } else if (seaportAddress.toLowerCase() !== txTo.toLowerCase()) {
            log(`[batch-seaport] Mixed Seaport addresses: ${seaportAddress} vs ${txTo}`, "opensea");
            return null;
          }

          const txValue = txn?.value ? BigInt(txn.value) : BigInt(0);
          totalValue += txValue;
          orderMap.push({ purchaseId: resp.purchaseId, orderCount: 1 });
          allOrders.push(syntheticOrder);
          continue;
        }
        
        log(`[batch-seaport] Cannot extract order data for purchase ${resp.purchaseId}, falling back to individual`, "opensea");
        return null;
      }

      const txTo = txn?.to;
      if (!txTo) {
        log(`[batch-seaport] No target address for purchase ${resp.purchaseId}`, "opensea");
        return null;
      }

      if (seaportAddress === null) {
        seaportAddress = txTo;
      } else if (seaportAddress.toLowerCase() !== txTo.toLowerCase()) {
        log(`[batch-seaport] Mixed Seaport addresses: ${seaportAddress} vs ${txTo}`, "opensea");
        return null;
      }

      const txValue = txn?.value ? BigInt(txn.value) : BigInt(0);
      totalValue += txValue;

      orderMap.push({ purchaseId: resp.purchaseId, orderCount: orders.length });

      for (const order of orders) {
        allOrders.push(order);
      }
    }

    if (!seaportAddress || allOrders.length === 0) {
      log(`[batch-seaport] No valid orders to batch`, "opensea");
      return null;
    }

    for (const order of allOrders) {
      const params = order.parameters;
      for (const item of [...(params.offer || []), ...(params.consideration || [])]) {
        const itemType = Number(item.itemType);
        if (itemType === 4 || itemType === 5) {
          log(`[batch-seaport] Criteria-based item found (itemType=${itemType}), falling back to individual`, "opensea");
          return null;
        }
      }
    }

    let fulfillerConduitKey = "0x0000000000000000000000000000000000000000000000000000000000000000";
    for (const resp of fulfillmentResponses) {
      const inputData = resp.fulfillment?.fulfillment_data?.transaction?.input_data;
      if (inputData?.parameters?.fulfillerConduitKey) {
        const key = inputData.parameters.fulfillerConduitKey;
        if (fulfillerConduitKey === "0x0000000000000000000000000000000000000000000000000000000000000000") {
          fulfillerConduitKey = key;
        } else if (fulfillerConduitKey !== key) {
          log(`[batch-seaport] Mixed fulfiller conduit keys, falling back to individual`, "opensea");
          return null;
        }
      }
    }

    const advancedOrders = allOrders.map((order: any) => {
      const params = order.parameters;
      return {
        parameters: {
          offerer: params.offerer,
          zone: params.zone,
          offer: (params.offer || []).map((o: any) => ({
            itemType: Number(o.itemType),
            token: o.token,
            identifierOrCriteria: String(o.identifierOrCriteria),
            startAmount: String(o.startAmount),
            endAmount: String(o.endAmount),
          })),
          consideration: (params.consideration || []).map((c: any) => ({
            itemType: Number(c.itemType),
            token: c.token,
            identifierOrCriteria: String(c.identifierOrCriteria),
            startAmount: String(c.startAmount),
            endAmount: String(c.endAmount),
            recipient: c.recipient,
          })),
          orderType: Number(params.orderType),
          startTime: String(params.startTime),
          endTime: String(params.endTime),
          zoneHash: params.zoneHash,
          salt: String(params.salt),
          conduitKey: params.conduitKey,
          totalOriginalConsiderationItems: Number(params.totalOriginalConsiderationItems),
        },
        numerator: 1,
        denominator: 1,
        signature: order.signature,
        extraData: order.extraData || "0x",
      };
    });

    const offerFulfillments: Array<Array<{ orderIndex: number; itemIndex: number }>> = [];
    const considerationFulfillments: Array<Array<{ orderIndex: number; itemIndex: number }>> = [];

    for (let i = 0; i < allOrders.length; i++) {
      const params = allOrders[i].parameters;
      for (let j = 0; j < (params.offer?.length || 0); j++) {
        offerFulfillments.push([{ orderIndex: i, itemIndex: j }]);
      }
      for (let j = 0; j < (params.consideration?.length || 0); j++) {
        considerationFulfillments.push([{ orderIndex: i, itemIndex: j }]);
      }
    }

    const iface = new ethers.Interface(SEAPORT_FULFILL_AVAILABLE_ABI);
    const encoded = iface.encodeFunctionData("fulfillAvailableAdvancedOrders", [
      advancedOrders,
      [],
      offerFulfillments,
      considerationFulfillments,
      fulfillerConduitKey,
      recipientAddress,
      allOrders.length,
    ]);

    log(`[batch-seaport] Encoded batch tx: ${allOrders.length} orders, target=${seaportAddress}, value=${totalValue.toString()}, data=${encoded.slice(0, 40)}...`, "opensea");

    return {
      to: seaportAddress,
      data: encoded,
      value: totalValue.toString(),
      purchaseIds: fulfillmentResponses.map(r => r.purchaseId),
    };
  } catch (err: any) {
    log(`[batch-seaport] Failed to construct batch tx: ${err.message}`, "opensea");
    return null;
  }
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
    const fdKeys = Object.keys(data?.fulfillment_data || {});
    const hasOrders = !!(data?.fulfillment_data?.orders?.length);
    const txn = data?.fulfillment_data?.transaction;
    if (txn) {
      log(`Fulfillment OK for ${orderHash}: to=${txn.to}, hasData=${!!txn.data}, hasInputData=${!!txn.input_data}, fn=${(txn.function as string)?.slice(0, 80) || 'none'}, value=${txn.value}, fdKeys=${JSON.stringify(fdKeys)}, hasOrders=${hasOrders}, ordersCount=${data?.fulfillment_data?.orders?.length || 0}`, "opensea");

      if (!txn.data && txn.input_data && txn.function) {
        log(`[fulfillment] No pre-encoded data, encoding from input_data + function signature`, "opensea");
        const encoded = tryEncodeCalldata(txn.function as string, txn.input_data);
        if (encoded) {
          txn.data = encoded;
          log(`[fulfillment] Encoded calldata successfully (${encoded.slice(0, 20)}...)`, "opensea");
        } else {
          log(`[fulfillment] WARNING: Failed to encode calldata for ${orderHash}`, "opensea");
        }
      }

      if (txn.data) {
        log(`Fulfillment has data (length ${txn.data.length}): ${txn.data.slice(0, 74)}...`, "opensea");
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
