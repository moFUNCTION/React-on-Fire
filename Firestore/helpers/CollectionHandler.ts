import {
  type CollectionReference,
  type Firestore,
  collection,
  collectionGroup,
  query,
  getDocs,
  where,
  orderBy,
  limit,
  startAfter,
  endBefore,
  limitToLast,
  onSnapshot,
  getAggregateFromServer,
  sum,
  average,
  count,
  or as orQuery,
  type Query,
  type QueryConstraint,
  type QueryCompositeFilterConstraint,
  type DocumentSnapshot,
  serverTimestamp,
  writeBatch,
  doc,
  type WhereFilterOp,
  type OrderByDirection,
} from "firebase/firestore";

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

/**
 * Supported Firestore query operators
 */
export type FirestoreOperator =
  | "=="
  | "!="
  | "<"
  | ">"
  | "<="
  | ">="
  | "in"
  | "not-in"
  | "array-contains"
  | "array-contains-any";

/**
 * Where clause configuration
 */
export interface WhereQuery {
  field: string;
  operator: FirestoreOperator;
  value: any;
  or?: {
    field: string;
    operator: FirestoreOperator;
    value: any;
  };
}

/**
 * Order by configuration
 */
export interface OrderByQuery {
  field: string;
  direction?: OrderByDirection;
}

/**
 * Aggregation configuration
 */
export interface AggregationConfig {
  type: "sum" | "average" | "count";
  field?: string;
  key?: string;
}

/**
 * Pagination options
 */
export interface PaginationOptions {
  pageSize?: number;
  startAfterDoc?: DocumentSnapshot;
  endBeforeDoc?: DocumentSnapshot;
}

/**
 * Query options
 */
export interface QueryOptions {
  where?: WhereQuery[];
  orderBy?: OrderByQuery[];
  limit?: number;
  startAfter?: DocumentSnapshot;
  endBefore?: DocumentSnapshot;
}

/**
 * Document data with ID
 */
export interface CollectionData {
  id: string;
  [key: string]: any;
}

/**
 * Aggregation result
 */
export interface AggregateResult {
  [key: string]: number;
}

/**
 * Batch operation result
 */
export interface BatchOperationResult {
  success: boolean;
  processedCount: number;
  failedIds?: string[];
  error?: string;
}

// ============================================================================
// COLLECTION HANDLER CLASS
// ============================================================================

export class CollectionHandler {
  private readonly firestore: Firestore;
  private readonly collectionName: string;
  private readonly collectionRef?: CollectionReference;
  private readonly collectionGroupQuery?: Query;
  private readonly isCollectionGroup: boolean;

  constructor({
    firestore,
    $collection,
    isCollectionGroup = false,
  }: {
    firestore: Firestore;
    $collection: string;
    isCollectionGroup?: boolean;
  }) {
    if (!firestore) {
      throw new Error("Firestore instance is required");
    }
    if (!$collection || typeof $collection !== "string") {
      throw new Error("Collection name must be a non-empty string");
    }

    this.firestore = firestore;
    this.collectionName = $collection;
    this.isCollectionGroup = isCollectionGroup;

    // Properly handle collection vs collection group
    if (isCollectionGroup) {
      this.collectionGroupQuery = collectionGroup(this.firestore, $collection);
    } else {
      this.collectionRef = collection(this.firestore, $collection);
    }
  }

  // ========================================================================
  // PRIVATE HELPER METHODS
  // ========================================================================

  /**
   * Get the base query (handles both collection and collection group)
   */
  private getBaseQuery(): Query {
    if (this.isCollectionGroup) {
      return this.collectionGroupQuery as Query;
    }
    return this.collectionRef as Query;
  }

  /**
   * Validate field name
   */
  private validateField(field: string, context: string): void {
    if (!field || typeof field !== "string") {
      throw new Error(`${context}: Field name must be a non-empty string`);
    }
  }

  /**
   * Validate page size
   */
  private validatePageSize(pageSize: number, context: string): void {
    if (pageSize <= 0 || !Number.isInteger(pageSize)) {
      throw new Error(
        `${context}: Page size must be a positive integer, got ${pageSize}`
      );
    }
  }

  /**
   * Validate operator
   */
  private validateOperator(operator: string, context: string): void {
    const validOperators: FirestoreOperator[] = [
      "==",
      "!=",
      "<",
      ">",
      "<=",
      ">=",
      "in",
      "not-in",
      "array-contains",
      "array-contains-any",
    ];

    if (!validOperators.includes(operator as FirestoreOperator)) {
      throw new Error(
        `${context}: Invalid operator "${operator}". Valid operators: ${validOperators.join(", ")}`
      );
    }
  }

  /**
   * Check if batch operations are allowed
   */
  private ensureBatchOperationsAllowed(): void {
    if (this.isCollectionGroup) {
      throw new Error(
        "Batch operations are not supported for collection groups. Use a specific collection path instead."
      );
    }
  }

  /**
   * Build a query with where, orderBy, and pagination constraints
   */
  private buildQuery(options: QueryOptions = {}): Query {
    const constraints: (QueryConstraint | QueryCompositeFilterConstraint)[] =
      [];

    // Add where constraints
    if (options.where && options.where.length > 0) {
      options.where.forEach(({ field, operator, value, or }) => {
        this.validateField(field, "buildQuery");
        this.validateOperator(operator, "buildQuery");

        if (value !== undefined && value !== null) {
          if (or?.field && or?.operator && or?.value !== undefined) {
            // Validate OR clause
            this.validateField(or.field, "buildQuery (OR clause)");
            this.validateOperator(or.operator, "buildQuery (OR clause)");

            // OR query
            constraints.push(
              orQuery(
                where(field, operator as WhereFilterOp, value),
                where(or.field, or.operator as WhereFilterOp, or.value)
              )
            );
          } else {
            // Single where constraint
            constraints.push(where(field, operator as WhereFilterOp, value));
          }
        }
      });
    }

    // Add orderBy constraints
    if (options.orderBy && options.orderBy.length > 0) {
      options.orderBy.forEach(({ field, direction = "asc" }) => {
        this.validateField(field, "buildQuery (orderBy)");
        constraints.push(orderBy(field, direction));
      });
    }

    // Add limit
    if (options.limit && options.limit > 0) {
      constraints.push(limit(options.limit));
    }

    // Add pagination
    if (options.startAfter) {
      constraints.push(startAfter(options.startAfter));
    }
    if (options.endBefore) {
      constraints.push(endBefore(options.endBefore));
    }

    return query(
      this.getBaseQuery(),
      ...(constraints as QueryConstraint[]),
    );
  }

  // ========================================================================
  // READ OPERATIONS
  // ========================================================================

  /**
   * Get all documents from collection with pagination
   * @param pageSize - Number of documents to fetch (default: 100)
   * @param startAfterDoc - Document snapshot to start after
   */
  async getAllDocuments(
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validatePageSize(pageSize, "getAllDocuments");

      const constraints: QueryConstraint[] = [limit(pageSize)];
      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to get all documents: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Query documents with filters, ordering, and pagination
   */
  async queryDocuments(options: QueryOptions = {}): Promise<CollectionData[]> {
    try {
      const q = this.buildQuery(options);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to query documents: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Search documents by single field with pagination
   */
  async searchByField(
    field: string,
    value: any,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "searchByField");
      this.validatePageSize(pageSize, "searchByField");

      const constraints: QueryConstraint[] = [
        where(field, "==", value),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to search documents: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get documents matching multiple conditions with AND logic and pagination
   */
  async getDocumentsByConditions(
    conditions: Array<{
      field: string;
      operator: FirestoreOperator;
      value: any;
    }>,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      if (!conditions || conditions.length === 0) {
        throw new Error("At least one condition is required");
      }

      this.validatePageSize(pageSize, "getDocumentsByConditions");

      const constraints: QueryConstraint[] = conditions.map((c) => {
        this.validateField(c.field, "getDocumentsByConditions");
        this.validateOperator(c.operator, "getDocumentsByConditions");
        return where(c.field, c.operator as WhereFilterOp, c.value);
      });

      constraints.push(limit(pageSize));

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to get documents by conditions: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get documents with OR condition (field has one of multiple values) with pagination
   */
  async getDocumentsWithOrCondition(
    field: string,
    values: any[],
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "getDocumentsWithOrCondition");
      this.validatePageSize(pageSize, "getDocumentsWithOrCondition");

      if (!Array.isArray(values)) {
        throw new Error("Values must be an array");
      }

      if (values.length === 0) {
        return [];
      }

      if (values.length === 1) {
        return this.searchByField(field, values[0], pageSize, startAfterDoc);
      }

      if (values.length > 30) {
        throw new Error(
          "Firestore 'in' operator supports a maximum of 30 comparison values"
        );
      }

      const constraints: QueryConstraint[] = [
        where(field, "in", values),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to get documents with OR condition: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get documents with array contains with pagination
   */
  async getDocumentsWithArrayContains(
    field: string,
    value: any,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "getDocumentsWithArrayContains");
      this.validatePageSize(pageSize, "getDocumentsWithArrayContains");

      const constraints: QueryConstraint[] = [
        where(field, "array-contains", value),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to get documents with array contains: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get documents with range query and pagination
   */
  async getDocumentsInRange(
    field: string,
    startValue: any,
    endValue: any,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "getDocumentsInRange");
      this.validatePageSize(pageSize, "getDocumentsInRange");

      const constraints: QueryConstraint[] = [
        where(field, ">=", startValue),
        where(field, "<=", endValue),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to get documents in range: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get documents ordered by field with pagination
   */
  async getDocumentsOrderedBy(
    field: string,
    direction: OrderByDirection = "asc",
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "getDocumentsOrderedBy");
      this.validatePageSize(pageSize, "getDocumentsOrderedBy");

      const constraints: QueryConstraint[] = [
        orderBy(field, direction),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to get ordered documents: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get paginated documents (next page)
   */
  async getNextPage(
    lastDocSnapshot: DocumentSnapshot,
    pageSize: number,
    options: QueryOptions = {}
  ): Promise<CollectionData[]> {
    try {
      if (!lastDocSnapshot) {
        throw new Error("Last document snapshot is required for pagination");
      }

      this.validatePageSize(pageSize, "getNextPage");

      const q = this.buildQuery({
        ...options,
        startAfter: lastDocSnapshot,
        limit: pageSize,
      });

      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to get next page: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get paginated documents (previous page)
   */
  async getPreviousPage(
    firstDocSnapshot: DocumentSnapshot,
    pageSize: number,
    options: QueryOptions = {}
  ): Promise<CollectionData[]> {
    try {
      if (!firstDocSnapshot) {
        throw new Error("First document snapshot is required for pagination");
      }

      this.validatePageSize(pageSize, "getPreviousPage");

      // Build base query without pagination
      const baseQ = this.buildQuery({
        ...options,
        limit: undefined,
        startAfter: undefined,
        endBefore: undefined,
      });

      // Add pagination for previous page
      const q = query(
        baseQ,
        endBefore(firstDocSnapshot),
        limitToLast(pageSize)
      );

      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to get previous page: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  // ========================================================================
  // AGGREGATION OPERATIONS
  // ========================================================================

  /**
   * Get aggregated data (sum, average, count)
   */
  async getAggregates(
    aggregations: AggregationConfig[],
    whereQueries?: WhereQuery[]
  ): Promise<AggregateResult> {
    try {
      if (!aggregations || aggregations.length === 0) {
        throw new Error("At least one aggregation configuration is required");
      }

      const options: QueryOptions = { where: whereQueries };
      const q = this.buildQuery(options);

      const aggObject: any = {};

      aggregations.forEach(({ type, field, key }) => {
        const finalKey = key || field || type;

        if (type === "sum" || type === "average") {
          if (!field) {
            throw new Error(
              `Field is required for ${type} aggregation with key "${finalKey}"`
            );
          }
          this.validateField(field, `getAggregates (${type})`);
        }

        if (type === "sum") {
          aggObject[finalKey] = sum(field!);
        } else if (type === "average") {
          aggObject[finalKey] = average(field!);
        } else if (type === "count") {
          aggObject[finalKey] = count();
        }
      });

      const result = await getAggregateFromServer(q, aggObject);
      return result.data() as AggregateResult;
    } catch (error) {
      throw new Error(
        `Failed to get aggregates: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Count documents in collection
   */
  async countDocuments(whereQueries?: WhereQuery[]): Promise<number> {
    try {
      const result = await this.getAggregates(
        [{ type: "count", key: "count" }],
        whereQueries
      );
      return result.count || 0;
    } catch (error) {
      throw new Error(
        `Failed to count documents: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Sum a numeric field
   */
  async sumField(field: string, whereQueries?: WhereQuery[]): Promise<number> {
    try {
      this.validateField(field, "sumField");

      const result = await this.getAggregates(
        [{ type: "sum", field, key: "sum" }],
        whereQueries
      );
      return result.sum || 0;
    } catch (error) {
      throw new Error(
        `Failed to sum field: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Average a numeric field
   */
  async averageField(
    field: string,
    whereQueries?: WhereQuery[]
  ): Promise<number> {
    try {
      this.validateField(field, "averageField");

      const result = await this.getAggregates(
        [{ type: "average", field, key: "average" }],
        whereQueries
      );
      return result.average || 0;
    } catch (error) {
      throw new Error(
        `Failed to average field: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  // ========================================================================
  // REAL-TIME LISTENERS
  // ========================================================================

  /**
   * Subscribe to real-time document changes
   */
  onCollectionChange(
    callback: (data: CollectionData[]) => void,
    errorCallback?: (error: Error) => void,
    options: QueryOptions = {}
  ): () => void {
    try {
      const q = this.buildQuery(options);

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          try {
            const data = snapshot.docs.map((doc) => ({
              id: doc.id,
              ...doc.data(),
            }));
            callback(data);
          } catch (err) {
            if (errorCallback) {
              errorCallback(
                err instanceof Error
                  ? err
                  : new Error(`Snapshot processing error: ${String(err)}`)
              );
            }
          }
        },
        (error) => {
          if (errorCallback) {
            errorCallback(
              new Error(
                `Real-time listener error: ${error instanceof Error ? error.message : String(error)}`
              )
            );
          }
        }
      );

      return unsubscribe;
    } catch (error) {
      throw new Error(
        `Failed to set up real-time listener: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Subscribe to aggregated data changes
   */
  onAggregatesChange(
    aggregations: AggregationConfig[],
    callback: (data: AggregateResult) => void,
    errorCallback?: (error: Error) => void,
    whereQueries?: WhereQuery[]
  ): () => void {
    try {
      if (!aggregations || aggregations.length === 0) {
        throw new Error("At least one aggregation configuration is required");
      }

      const options: QueryOptions = { where: whereQueries };
      const q = this.buildQuery(options);

      const aggObject: any = {};

      aggregations.forEach(({ type, field, key }) => {
        const finalKey = key || field || type;

        if (type === "sum" || type === "average") {
          if (!field) {
            throw new Error(`Field is required for ${type} aggregation`);
          }
        }

        if (type === "sum") {
          aggObject[finalKey] = sum(field!);
        } else if (type === "average") {
          aggObject[finalKey] = average(field!);
        } else if (type === "count") {
          aggObject[finalKey] = count();
        }
      });

      const unsubscribe = onSnapshot(
        q,
        async () => {
          try {
            const result = await getAggregateFromServer(q, aggObject);
            callback(result.data() as AggregateResult);
          } catch (err) {
            if (errorCallback) {
              errorCallback(
                err instanceof Error
                  ? err
                  : new Error(`Aggregation error: ${String(err)}`)
              );
            }
          }
        },
        (error) => {
          if (errorCallback) {
            errorCallback(
              new Error(
                `Real-time aggregates error: ${error instanceof Error ? error.message : String(error)}`
              )
            );
          }
        }
      );

      return unsubscribe;
    } catch (error) {
      throw new Error(
        `Failed to set up real-time aggregates listener: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  // ========================================================================
  // BATCH OPERATIONS
  // ========================================================================

  /**
   * Batch update multiple documents
   */
  async batchUpdateDocuments(
    updates: Array<{ docId: string; data: any }>
  ): Promise<BatchOperationResult> {
    try {
      this.ensureBatchOperationsAllowed();

      if (!updates || updates.length === 0) {
        throw new Error("At least one update is required");
      }

      if (updates.length > 500) {
        throw new Error(
          "Firestore batch operations support a maximum of 500 operations"
        );
      }

      const batch = writeBatch(this.firestore);

      for (const { docId, data } of updates) {
        if (!docId || typeof docId !== "string") {
          throw new Error("Each update must have a valid docId");
        }

        const docRef = doc(this.collectionRef!, docId);
        batch.update(docRef, {
          ...data,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      return {
        success: true,
        processedCount: updates.length,
      };
    } catch (error) {
      return {
        success: false,
        processedCount: 0,
        error:
          error instanceof Error
            ? error.message
            : `Failed to batch update: ${String(error)}`,
      };
    }
  }

  /**
   * Batch delete multiple documents
   */
  async batchDeleteDocuments(docIds: string[]): Promise<BatchOperationResult> {
    try {
      this.ensureBatchOperationsAllowed();

      if (!docIds || docIds.length === 0) {
        throw new Error("At least one document ID is required");
      }

      if (docIds.length > 500) {
        throw new Error(
          "Firestore batch operations support a maximum of 500 operations"
        );
      }

      const batch = writeBatch(this.firestore);

      for (const docId of docIds) {
        if (!docId || typeof docId !== "string") {
          throw new Error("Each document ID must be a non-empty string");
        }

        const docRef = doc(this.collectionRef!, docId);
        batch.delete(docRef);
      }

      await batch.commit();

      return {
        success: true,
        processedCount: docIds.length,
      };
    } catch (error) {
      return {
        success: false,
        processedCount: 0,
        error:
          error instanceof Error
            ? error.message
            : `Failed to batch delete: ${String(error)}`,
      };
    }
  }

  /**
   * Batch create multiple documents
   */
  async batchCreateDocuments(
    documents: Array<{ docId?: string; data: any }>
  ): Promise<{ success: boolean; createdIds: string[]; error?: string }> {
    try {
      this.ensureBatchOperationsAllowed();

      if (!documents || documents.length === 0) {
        throw new Error("At least one document is required");
      }

      if (documents.length > 500) {
        throw new Error(
          "Firestore batch operations support a maximum of 500 operations"
        );
      }

      const batch = writeBatch(this.firestore);
      const createdIds: string[] = [];

      for (const { docId, data } of documents) {
        const finalDocId =
          docId ||
          `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        const docRef = doc(this.collectionRef!, finalDocId);
        batch.set(docRef, {
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        createdIds.push(finalDocId);
      }

      await batch.commit();

      return {
        success: true,
        createdIds,
      };
    } catch (error) {
      return {
        success: false,
        createdIds: [],
        error:
          error instanceof Error
            ? error.message
            : `Failed to batch create: ${String(error)}`,
      };
    }
  }

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  /**
   * Check if collection has any documents
   */
  async hasDocuments(): Promise<boolean> {
    try {
      const q = query(this.getBaseQuery(), limit(1));
      const snapshot = await getDocs(q);
      return !snapshot.empty;
    } catch (error) {
      throw new Error(
        `Failed to check collection: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get collection size
   */
  async getCollectionSize(): Promise<number> {
    try {
      return await this.countDocuments();
    } catch (error) {
      throw new Error(
        `Failed to get collection size: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get distinct values for a field with limit (to minimize doc reads)
   * Note: This only processes the first pageSize documents
   */
  async getDistinctValues(
    field: string,
    pageSize: number = 10
  ): Promise<any[]> {
    try {
      this.validateField(field, "getDistinctValues");
      this.validatePageSize(pageSize, "getDistinctValues");

      console.warn(
        `getDistinctValues: Processing up to ${pageSize} documents. For large collections, consider using a different approach.`
      );

      const docs = await this.getAllDocuments(pageSize);
      const values = docs
        .map((doc) => doc[field])
        .filter((val) => val !== undefined && val !== null);

      return [...new Set(values)];
    } catch (error) {
      throw new Error(
        `Failed to get distinct values: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get documents with specific fields only and pagination
   * Note: Firestore doesn't support field projection, so this fetches full documents
   */
  async getDocumentsWithFields(
    fields: string[],
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<Partial<CollectionData>[]> {
    try {
      if (!fields || fields.length === 0) {
        throw new Error("At least one field is required");
      }

      this.validatePageSize(pageSize, "getDocumentsWithFields");

      fields.forEach((field) =>
        this.validateField(field, "getDocumentsWithFields")
      );

      const docs = await this.getAllDocuments(pageSize, startAfterDoc);

      return docs.map((doc) => {
        const result: any = { id: doc.id };
        fields.forEach((field) => {
          if (field in doc) {
            result[field] = doc[field];
          }
        });
        return result;
      });
    } catch (error) {
      throw new Error(
        `Failed to get documents with fields: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Export collection as JSON with limit (to minimize doc reads)
   */
  async exportAsJSON(
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<string> {
    try {
      this.validatePageSize(pageSize, "exportAsJSON");

      console.warn(
        `exportAsJSON: Exporting up to ${pageSize} documents. For large collections, use pagination.`
      );

      const docs = await this.getAllDocuments(pageSize, startAfterDoc);
      return JSON.stringify(docs, null, 2);
    } catch (error) {
      throw new Error(
        `Failed to export collection: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  // ========================================================================
  // ADVANCED SEARCH & QUERY METHODS
  // ========================================================================

  /**
   * Search documents with prefix match (startsWith) with pagination
   */
  async searchByPrefix(
    field: string,
    prefix: string,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "searchByPrefix");
      this.validatePageSize(pageSize, "searchByPrefix");

      if (!prefix || typeof prefix !== "string") {
        throw new Error("Prefix must be a non-empty string");
      }

      const constraints: QueryConstraint[] = [
        where(field, ">=", prefix),
        where(field, "<", prefix + "\uf8ff"),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to search by prefix: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Search by numeric range with pagination
   */
  async searchByNumericRange(
    field: string,
    minValue: number,
    maxValue: number,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "searchByNumericRange");
      this.validatePageSize(pageSize, "searchByNumericRange");

      if (typeof minValue !== "number" || typeof maxValue !== "number") {
        throw new Error("Min and max values must be numbers");
      }

      if (minValue > maxValue) {
        throw new Error("Min value cannot be greater than max value");
      }

      const constraints: QueryConstraint[] = [
        where(field, ">=", minValue),
        where(field, "<=", maxValue),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to search by numeric range: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Search by date range with pagination
   */
  async searchByDateRange(
    field: string,
    startDate: Date,
    endDate: Date,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "searchByDateRange");
      this.validatePageSize(pageSize, "searchByDateRange");

      if (!(startDate instanceof Date) || !(endDate instanceof Date)) {
        throw new Error("Start and end dates must be Date objects");
      }

      if (startDate > endDate) {
        throw new Error("Start date cannot be after end date");
      }

      const constraints: QueryConstraint[] = [
        where(field, ">=", startDate),
        where(field, "<=", endDate),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to search by date range: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Search documents with greater than comparison and pagination
   */
  async searchGreaterThan(
    field: string,
    value: any,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "searchGreaterThan");
      this.validatePageSize(pageSize, "searchGreaterThan");

      const constraints: QueryConstraint[] = [
        where(field, ">", value),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to search greater than: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Search documents with less than comparison and pagination
   */
  async searchLessThan(
    field: string,
    value: any,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "searchLessThan");
      this.validatePageSize(pageSize, "searchLessThan");

      const constraints: QueryConstraint[] = [
        where(field, "<", value),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to search less than: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Search documents with not equal comparison and pagination
   */
  async searchNotEqual(
    field: string,
    value: any,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      this.validateField(field, "searchNotEqual");
      this.validatePageSize(pageSize, "searchNotEqual");

      const constraints: QueryConstraint[] = [
        where(field, "!=", value),
        limit(pageSize),
      ];

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to search not equal: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Advanced search with multiple operators using Firestore queries with pagination
   */
  async advancedSearch(
    searchConfigs: Array<{
      field: string;
      operator: FirestoreOperator;
      value: any;
    }>,
    pageSize: number = 10,
    startAfterDoc?: DocumentSnapshot
  ): Promise<CollectionData[]> {
    try {
      if (!searchConfigs || searchConfigs.length === 0) {
        throw new Error("At least one search configuration is required");
      }

      this.validatePageSize(pageSize, "advancedSearch");

      const constraints: QueryConstraint[] = [];

      for (const { field, operator, value } of searchConfigs) {
        this.validateField(field, "advancedSearch");
        this.validateOperator(operator, "advancedSearch");

        if (value !== undefined && value !== null) {
          constraints.push(where(field, operator as WhereFilterOp, value));
        }
      }

      constraints.push(limit(pageSize));

      if (startAfterDoc) {
        constraints.push(startAfter(startAfterDoc));
      }

      const q = query(this.getBaseQuery(), ...constraints);
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(
        `Failed to perform advanced search: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  // ========================================================================
  // UTILITY GETTERS
  // ========================================================================

  /**
   * Get the collection name
   */
  getCollectionName(): string {
    return this.collectionName;
  }

  /**
   * Check if this is a collection group query
   */
  isGroup(): boolean {
    return this.isCollectionGroup;
  }
}
