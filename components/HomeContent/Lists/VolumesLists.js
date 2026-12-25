import React, { useEffect, useState } from "react";
import {
  Box,
  SkeletonCircle,
  SkeletonText,
  SimpleGrid,
} from "@chakra-ui/react";
import VolumesBooks from "./VolumesBooks";

const VolumesLists = ({ header, pageid, query }) => {
  const [volumes, setVolumes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const getVolumesfromURl = async () => {
      try {
        const res = await fetch(
          `/api/books/volumes/${encodeURIComponent(query)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error(`Request failed with status ${res.status}`);
        }
        const data = await res.json();
        if (isMounted) {
          setVolumes(Array.isArray(data?.items) ? data.items : []);
          setLoading(false);
        }
      } catch (error) {
        if (error?.name === "AbortError") return;
        console.error("Failed to fetch volumes list:", error);
        if (isMounted) {
          setVolumes([]);
          setLoading(false);
        }
      }
    };

    getVolumesfromURl();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [query]);

  if (loading) {
    return (
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing="10">
        {[...Array(2)].map((_, i) => (
          <BookInfoSmallSkeleton key={i} />
        ))}
      </SimpleGrid>
    );
  }

  return (
    <>
      <div id={pageid}>
        {volumes != null && <VolumesBooks volumes={volumes} header={header} />}
      </div>
    </>
  );
};

const BookInfoSmallSkeleton = () => {
  return (
    <>
      <Box padding="10" mt="2%" boxShadow="lg" bg="white">
        <SkeletonCircle
          size={{ base: "150px", lg: "150px", md: "100px", sm: "100px" }}
        />
        <SkeletonText mt="10" noOfLines={6} spacing="5" />
      </Box>
    </>
  );
};

export default VolumesLists;
