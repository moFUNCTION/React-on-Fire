import {
  collection,
  doc,
  Firestore,
  CollectionReference,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  increment,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
  query,
  where,
  limit,
  getDocs,
} from "firebase/firestore";

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface DocumentData {
  [key: string]: any;
}

// ============================================================================
// DOCUMENT CLASS
// ============================================================================

export class Document {
  id;
  private readonly collection: CollectionReference;
  private readonly firestore: Firestore;

  constructor({
    id,
    firestore,
    $collection,
  }: {
    id: string;
    firestore: Firestore;
    $collection: string;
  }) {
    this.id = id;
    this.firestore = firestore;
    this.collection = collection(this.firestore, $collection);
  }

  // ========================================================================
  // READ OPERATIONS
  // ========================================================================

  /**
   * Get a single document by ID
   */
  async getDocument(docId?: string): Promise<DocumentData | null> {
    try {
      const documentId = docId || this.id;
      const docRef = doc(this.collection, documentId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() };
      }
      return null;
    } catch (error) {
      throw new Error(
        `Failed to get document: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Check if a document exists
   */
  async documentExists(docId?: string): Promise<boolean> {
    try {
      const documentId = docId || this.id;
      const docRef = doc(this.collection, documentId);
      const docSnap = await getDoc(docRef);
      return docSnap.exists();
    } catch (error) {
      throw new Error(
        `Failed to check document existence: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // ========================================================================
  // WRITE OPERATIONS
  // ========================================================================

  /**
   * Create a new document with auto-generated ID or specific ID
   */
  async createDocument(
    data: DocumentData,
    docId?: string,
  ): Promise<{ id: string; success: boolean }> {
    try {
      const documentId = docId || this.id;
      const docRef = doc(this.collection, documentId);

      // Add timestamp
      const dataWithTimestamp = {
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(docRef, dataWithTimestamp);
      return { id: documentId, success: true };
    } catch (error) {
      throw new Error(
        `Failed to create document: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Set document data (overwrites entire document)
   */
  async setDocument(
    data: DocumentData,
    docId?: string,
    merge = false,
  ): Promise<void> {
    try {
      const documentId = docId || this.id;
      const docRef = doc(this.collection, documentId);
      await setDoc(docRef, data, { merge });
    } catch (error) {
      throw new Error(
        `Failed to set document: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Update specific fields in a document
   */
  async updateDocument(
    data: Partial<DocumentData>,
    docId?: string,
  ): Promise<void> {
    try {
      const documentId = docId || this.id;
      const docRef = doc(this.collection, documentId);

      const dataWithTimestamp = {
        ...data,
        updatedAt: serverTimestamp(),
      };

      await updateDoc(docRef, dataWithTimestamp);
    } catch (error) {
      throw new Error(
        `Failed to update document: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Delete a document
   */
  async deleteDocument(docId?: string): Promise<void> {
    try {
      const documentId = docId || this.id;
      const docRef = doc(this.collection, documentId);
      await deleteDoc(docRef);
    } catch (error) {
      throw new Error(
        `Failed to delete document: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Increment a numeric field
   */
  async incrementField(
    field: string,
    value: number = 1,
    docId?: string,
  ): Promise<void> {
    try {
      const documentId = docId || this.id;
      const docRef = doc(this.collection, documentId);
      await updateDoc(docRef, {
        [field]: increment(value),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      throw new Error(
        `Failed to increment field: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Add element to array field
   */
  async addToArray(field: string, element: any, docId?: string): Promise<void> {
    try {
      const documentId = docId || this.id;
      const docRef = doc(this.collection, documentId);
      await updateDoc(docRef, {
        [field]: arrayUnion(element),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      throw new Error(
        `Failed to add to array: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Remove element from array field
   */
  async removeFromArray(
    field: string,
    element: any,
    docId?: string,
  ): Promise<void> {
    try {
      const documentId = docId || this.id;
      const docRef = doc(this.collection, documentId);
      await updateDoc(docRef, {
        [field]: arrayRemove(element),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      throw new Error(
        `Failed to remove from array: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // ========================================================================
  // BATCH OPERATIONS
  // ========================================================================

  // Removed: Batch operations only work with multiple documents
  // For multi-document operations, use a separate Collection class

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  /**
   * Get document with specific fields only
   */
  async getDocumentFields(
    fields: string[],
    docId?: string,
  ): Promise<Partial<DocumentData> | null> {
    try {
      const document = await this.getDocument(docId);
      if (!document) return null;

      const result: Partial<DocumentData> = { id: document.id };
      for (const field of fields) {
        if (field in document) {
          result[field] = document[field];
        }
      }
      return result;
    } catch (error) {
      throw new Error(
        `Failed to get document fields: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Check if field exists in document
   */
  async fieldExists(field: string, docId?: string): Promise<boolean> {
    try {
      const document = await this.getDocument(docId);
      return document ? field in document : false;
    } catch (error) {
      throw new Error(
        `Failed to check field existence: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Check if a document with specific field exists in collection
   * If value is provided, checks if field equals that value
   * If value is not provided, checks if field exists and is not null
   */
  async documentWithFieldExists(field: string, value?: any): Promise<boolean> {
    try {
      const q =
        value !== undefined
          ? query(this.collection, where(field, "==", value), limit(1))
          : query(this.collection, where(field, "!=", null), limit(1));

      const querySnapshot = await getDocs(q);
      return !querySnapshot.empty;
    } catch (error) {
      throw new Error(
        `Failed to check document with field: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Get the size of a document (in bytes, approximate)
   */
  getDocumentSize(data: DocumentData): number {
    return JSON.stringify(data).length;
  }

  /**
   * Export document data as JSON
   */
  async exportAsJSON(docId?: string): Promise<string> {
    try {
      const document = await this.getDocument(docId);
      return JSON.stringify(document, null, 2);
    } catch (error) {
      throw new Error(
        `Failed to export document: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Clone a document
   */
  async cloneDocument(sourceDocId: string, targetDocId: string): Promise<void> {
    try {
      const sourceDoc = await this.getDocument(sourceDocId);
      if (!sourceDoc) {
        throw new Error("Source document not found");
      }

      // Remove ID and timestamps before cloning
      const { id, createdAt, updatedAt, ...dataToClone } = sourceDoc;

      await this.createDocument(dataToClone, targetDocId);
    } catch (error) {
      throw new Error(
        `Failed to clone document: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Get document change listeners
   */
  onDocumentChange(
    callback: (data: DocumentData | null) => void,
    docId?: string,
  ): () => void {
    const documentId = docId || this.id;
    const docRef = doc(this.collection, documentId);

    const unsubscribe = getDoc(docRef).then((docSnap) => {
      callback(docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null);
    });

    // Return dummy unsubscribe function
    return () => {};
  }
}
