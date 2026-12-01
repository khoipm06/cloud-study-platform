import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  HeadBucketCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  CopyObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export class S3Storage {
  readonly client: S3Client;
  constructor(
    readonly bucket: string,
    region = process.env.AWS_REGION,
  ) {
    this.client = new S3Client({ region });
  }
  async put(
    key: string,
    body: any,
    options?: { httpMetadata?: { contentType?: string } },
  ) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body instanceof ArrayBuffer ? new Uint8Array(body) : body,
        ContentType: options?.httpMetadata?.contentType,
      }),
    );
  }
  async get(key: string) {
    try {
      const object = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return {
        get body() {
          return object.Body!.transformToWebStream();
        },
        arrayBuffer: async () =>
          Uint8Array.from(await object.Body!.transformToByteArray()).buffer,
      };
    } catch (error) {
      if ((error as any).$metadata?.httpStatusCode === 404) return null;
      throw error;
    }
  }
  async head(key: string) {
    try {
      const head = await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: key,
          ChecksumMode: "ENABLED",
        }),
      );
      return {
        size: head.ContentLength,
        etag: head.ETag,
        checksum: head.ChecksumSHA256,
        mime: head.ContentType,
      };
    } catch (error) {
      if ((error as any).$metadata?.httpStatusCode === 404) return null;
      throw error;
    }
  }
  async ready() {
    await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
  }
  async delete(keys: string | string[]) {
    for (const key of Array.isArray(keys) ? keys : [keys])
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
      );
  }
  async list({ prefix, limit = 1000 }: { prefix: string; limit?: number }) {
    const result = await this.client.send(
      new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
        MaxKeys: limit,
      }),
    );
    return {
      objects: (result.Contents ?? []).map((object) => ({ key: object.Key! })),
    };
  }
  async download(key: string, name?: string, mime?: string) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentDisposition: name
          ? `attachment; filename*=UTF-8''${encodeURIComponent(name)}`
          : undefined,
        ResponseContentType: mime,
      }),
      { expiresIn: 300 },
    );
  }
  async upload(key: string, size: number, mime: string, checksum: string) {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentLength: size,
        ContentType: mime,
        ChecksumSHA256: checksum,
      }),
      {
        expiresIn: 300,
        signableHeaders: new Set(["content-type"]),
        unhoistableHeaders: new Set(["x-amz-checksum-sha256"]),
      },
    );
  }
  async prefix(key: string) {
    const result = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Range: "bytes=0-7",
      }),
    );
    return result.Body!.transformToByteArray();
  }
  async copy(source: string, destination: string, etag: string) {
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.bucket,
        Key: destination,
        CopySource: encodeURIComponent(this.bucket + "/" + source),
        CopySourceIfMatch: etag,
      }),
    );
  }
}
