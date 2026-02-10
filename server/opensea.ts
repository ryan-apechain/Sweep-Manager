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

function extractAdvancedOrders(inputData: any, orders: any[] | undefined): any[] {
  const result: any[] = [];

  if (inputData?.advancedOrder) {
    const ao = inputData.advancedOrder;
    const params = ao.parameters || ao;
    if (params?.offerer && params?.offer && params?.consideration) {
      result.push({
        parameters: params,
        numerator: ao.numerator ?? 1,
        denominator: ao.denominator ?? 1,
        signature: ao.signature || "0x",
        extraData: ao.extraData || "0x",
      });
    }
  }

  if (result.length === 0 && orders && orders.length > 0) {
    for (const order of orders) {
      const params = order.parameters;
      if (params?.offerer && params?.offer && params?.consideration) {
        result.push({
          parameters: params,
          numerator: order.numerator ?? 1,
          denominator: order.denominator ?? 1,
          signature: order.signature || "0x",
          extraData: order.extraData || inputData?.advancedOrder?.extraData || "0x",
        });
      }
    }
  }

  if (result.length === 0 && inputData?.order?.parameters?.offer && inputData?.order?.parameters?.consideration) {
    result.push({
      parameters: inputData.order.parameters,
      numerator: inputData.order.numerator ?? 1,
      denominator: inputData.order.denominator ?? 1,
      signature: inputData.order.signature || inputData.signature || "0x",
      extraData: inputData.order.extraData || inputData.extraData || "0x",
    });
  }

  if (result.length === 0 && inputData?.parameters?.offer && inputData?.parameters?.consideration && inputData?.parameters?.offerer) {
    result.push({
      parameters: inputData.parameters,
      numerator: 1,
      denominator: 1,
      signature: inputData.signature || "0x",
      extraData: inputData.extraData || "0x",
    });
  }

  return result;
}

function normalizeAdvancedOrder(extracted: any): any {
  const params = extracted.parameters;
  return {
    parameters: {
      offerer: params.offerer,
      zone: params.zone || ethers.ZeroAddress,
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
      zoneHash: params.zoneHash || "0x0000000000000000000000000000000000000000000000000000000000000000",
      salt: String(params.salt),
      conduitKey: params.conduitKey || "0x0000000000000000000000000000000000000000000000000000000000000000",
      totalOriginalConsiderationItems: Number(params.totalOriginalConsiderationItems),
    },
    numerator: Number(extracted.numerator) || 1,
    denominator: Number(extracted.denominator) || 1,
    signature: extracted.signature,
    extraData: extracted.extraData || "0x",
  };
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
    const advancedOrders: any[] = [];
    const batchedPurchaseIds: string[] = [];
    const allCriteriaResolvers: any[] = [];
    let orderIndexOffset = 0;
    let seaportAddress: string | null = null;
    let totalValue = BigInt(0);
    let fulfillerConduitKey = "0x0000000000000000000000000000000000000000000000000000000000000000";

    for (const resp of fulfillmentResponses) {
      const fulfillmentData = resp.fulfillment?.fulfillment_data;
      const txn = fulfillmentData?.transaction;
      const inputData = txn?.input_data;
      const orders = fulfillmentData?.orders;

      const fnName = (txn?.function as string)?.split("(")[0] || "unknown";
      log(`[batch-seaport] Purchase ${resp.purchaseId}: fn=${fnName}, inputDataKeys=${JSON.stringify(Object.keys(inputData || {}))}, ordersCount=${orders?.length || 0}`, "opensea");

      if (fnName.includes("fulfillBasicOrder")) {
        log(`[batch-seaport] Purchase ${resp.purchaseId} uses fulfillBasicOrder - skipping (not batchable)`, "opensea");
        continue;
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

      const extractedList = extractAdvancedOrders(inputData, orders);
      if (extractedList.length === 0) {
        log(`[batch-seaport] Could not extract any orders for purchase ${resp.purchaseId}. inputData keys: ${JSON.stringify(Object.keys(inputData || {}))}`, "opensea");
        return null;
      }

      log(`[batch-seaport] Extracted ${extractedList.length} order(s) for ${resp.purchaseId}: offerer=${extractedList[0].parameters.offerer}, extraData=${(extractedList[0].extraData || "0x").slice(0, 20)}...`, "opensea");

      let hasCriteria = false;
      for (const extracted of extractedList) {
        for (const item of [...(extracted.parameters.offer || []), ...(extracted.parameters.consideration || [])]) {
          const itemType = Number(item.itemType);
          if (itemType === 4 || itemType === 5) {
            log(`[batch-seaport] Criteria-based item found (itemType=${itemType}) in purchase ${resp.purchaseId}, skipping this order`, "opensea");
            hasCriteria = true;
            break;
          }
        }
        if (hasCriteria) break;
      }
      if (hasCriteria) {
        log(`[batch-seaport] Skipping purchase ${resp.purchaseId} due to criteria items`, "opensea");
        continue;
      }

      for (const extracted of extractedList) {
        advancedOrders.push(normalizeAdvancedOrder(extracted));
      }

      const criteriaResolvers = inputData?.criteriaResolvers || [];
      for (const cr of criteriaResolvers) {
        allCriteriaResolvers.push({
          ...cr,
          orderIndex: (cr.orderIndex || 0) + orderIndexOffset,
        });
      }
      orderIndexOffset += extractedList.length;
      batchedPurchaseIds.push(resp.purchaseId);

      const txValue = txn?.value ? BigInt(txn.value) : BigInt(0);
      totalValue += txValue;

      const fck = inputData?.fulfillerConduitKey;
      if (fck && fck !== "0x0000000000000000000000000000000000000000000000000000000000000000") {
        if (fulfillerConduitKey === "0x0000000000000000000000000000000000000000000000000000000000000000") {
          fulfillerConduitKey = fck;
        } else if (fulfillerConduitKey !== fck) {
          log(`[batch-seaport] Mixed fulfiller conduit keys, falling back`, "opensea");
          return null;
        }
      }
    }

    if (!seaportAddress || advancedOrders.length === 0 || batchedPurchaseIds.length < 2) {
      log(`[batch-seaport] Not enough batchable orders: ${advancedOrders.length} orders from ${batchedPurchaseIds.length} purchases`, "opensea");
      return null;
    }

    const offerFulfillments: Array<Array<{ orderIndex: number; itemIndex: number }>> = [];
    const considerationFulfillments: Array<Array<{ orderIndex: number; itemIndex: number }>> = [];

    const considGroups = new Map<string, Array<{ orderIndex: number; itemIndex: number }>>();

    for (let i = 0; i < advancedOrders.length; i++) {
      const params = advancedOrders[i].parameters;
      for (let j = 0; j < (params.offer?.length || 0); j++) {
        offerFulfillments.push([{ orderIndex: i, itemIndex: j }]);
      }
      for (let j = 0; j < (params.consideration?.length || 0); j++) {
        const item = params.consideration[j];
        const key = `${Number(item.itemType)}:${(item.token || ethers.ZeroAddress).toLowerCase()}:${(item.recipient || ethers.ZeroAddress).toLowerCase()}`;
        if (!considGroups.has(key)) considGroups.set(key, []);
        considGroups.get(key)!.push({ orderIndex: i, itemIndex: j });
      }
    }

    Array.from(considGroups.values()).forEach(components => {
      considerationFulfillments.push(components);
    });

    log(`[batch-seaport] Fulfillment groups: ${offerFulfillments.length} offer, ${considerationFulfillments.length} consideration (aggregated from ${advancedOrders.reduce((s, o) => s + (o.parameters.consideration?.length || 0), 0)} raw consideration items)`, "opensea");

    const iface = new ethers.Interface(SEAPORT_FULFILL_AVAILABLE_ABI);
    const encoded = iface.encodeFunctionData("fulfillAvailableAdvancedOrders", [
      advancedOrders,
      allCriteriaResolvers,
      offerFulfillments,
      considerationFulfillments,
      fulfillerConduitKey,
      recipientAddress,
      advancedOrders.length,
    ]);

    log(`[batch-seaport] SUCCESS: Encoded batch tx with ${advancedOrders.length} orders, target=${seaportAddress}, value=${totalValue.toString()}, calldata=${encoded.slice(0, 40)}...`, "opensea");

    return {
      to: seaportAddress,
      data: encoded,
      value: totalValue.toString(),
      purchaseIds: batchedPurchaseIds,
    };
  } catch (err: any) {
    log(`[batch-seaport] Failed to construct batch tx: ${err.message?.slice(0, 300)}`, "opensea");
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
      if (res.status === 404 || res.status === 400) {
        return { _error: "not_found", status: res.status };
      }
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
